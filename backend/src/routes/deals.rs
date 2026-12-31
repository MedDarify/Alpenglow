//! The pipeline: deals, who decides in them, and their way from the first talk to the end.
use crate::auth::Me;
use crate::books::{self, Note, today};
use crate::check;
use crate::core::advice::{self, Advice, Facts, QuoteFacts};
use crate::core::kinds::{DoingKind, Part, QuoteState, Source, Stage};
use crate::core::money::eur;
use crate::entities::{deal_people, deals, doings, events, people, threads};
use crate::error::{self, Api, Body, Path, Query, Result};
use crate::live::{self, News, Tag, notify};
use crate::routes::contacts::NewDoing;
use crate::routes::figures::Which;
use crate::routes::mail::{Thread, rows};
use crate::routes::quotes::{Quote, latest, quote};
use crate::routes::views::{self, Deal, Doing, Event, Who};
use crate::state::App;
use axum::extract::State;
use axum::routing::{get, post, put};
use axum::{Json, Router};
use chrono::{Duration, NaiveDate, Utc};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new()
        .route("/deals", get(list).post(add))
        .route("/deals/{id}", get(page).put(change))
        .route("/deals/{id}/stage", post(move_to))
        .route("/deals/{id}/people", put(set_people))
        .route("/deals/{id}/doings", post(log))
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct DealPerson {
    who: Who,
    part: Part,
    warmth: i64,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct DealPage {
    deal: Deal,
    advice: Advice,
    people: Vec<DealPerson>,
    quote: Option<Quote>,
    doings: Vec<Doing>,
    threads: Vec<Thread>,
    next: Option<Event>,
    may_change: bool,
}

/// All open deals, and those that were won or lost in the quarter.
async fn list(State(app): State<App>, _: Me, Query(w): Query<Which>) -> Api<Vec<Deal>> {
    let (quarter, _) = books::quarter(&app.db, w.quarter).await?;
    let closed =
        deals::Column::ClosedAt.gte(books::midnight(quarter.starts)).and(deals::Column::ClosedAt.lt(books::midnight(quarter.after())));
    let found = deals::Entity::find()
        .filter(Condition::any().add(deals::Column::Stage.is_in(Stage::OPEN)).add(closed))
        .apply_if(w.who, |find, who| find.filter(deals::Column::OwnerId.eq(who)))
        .order_by_asc(deals::Column::ClosesOn)
        .order_by_asc(deals::Column::Number)
        .all(&app.db)
        .await?;
    Ok(Json(views::deals(&app.db, found).await?))
}

/// "Casa Verde, Rooftop bar"
pub async fn title(db: &impl ConnectionTrait, d: &deals::Model) -> Result<String> {
    Ok(format!("{}, {}", books::account(db, d.account_id).await?.name, d.name))
}

fn first(name: &str) -> &str {
    name.split(' ').next().unwrap_or(name)
}

async fn show(db: &impl ConnectionTrait, me: &Me, id: Uuid) -> Api<DealPage> {
    let row = deals::Entity::find_by_id(id).one(db).await?.ok_or_else(|| error::missing("deal"))?;
    let parts = deal_people::Entity::find().filter(deal_people::Column::DealId.eq(id)).all(db).await?;
    let ids: Vec<Uuid> = parts.iter().map(|p| p.contact_id).chain([row.contact_id]).collect();
    let (known, warmth) = (views::people(db, ids.iter().copied()).await?, books::warmth(db, Some(ids)).await?);
    let mut people: Vec<DealPerson> = parts
        .iter()
        .filter_map(|p| {
            Some(DealPerson { who: known.get(&p.contact_id)?.clone(), part: p.part, warmth: books::warmth_of(&warmth, p.contact_id).score })
        })
        .collect();
    people.sort_by_key(|p| (p.part, p.who.name.clone()));
    let quote = match latest(db, id).await? {
        Some(q) => Some(quote(db, q, me.may_change(row.owner_id)).await?),
        None => None,
    };
    let next = views::next_event(db, Condition::all().add(events::Column::DealId.eq(id))).await?;
    let quiet = parts.iter().map(|p| p.contact_id).chain([row.contact_id]).filter_map(|c| books::warmth_of(&warmth, c).quiet).min();
    let advice = advice::next(&Facts {
        stage: row.stage,
        days_left: (row.closes_on - today()).num_days(),
        contact: known.get(&row.contact_id).map_or("them", |c| first(&c.name)),
        signer: people.iter().find(|p| p.part == Part::Signer).map(|p| first(&p.who.name)),
        quiet,
        quote: quote.as_ref().map(|q| QuoteFacts {
            state: q.state,
            seen: q.seen,
            out: q.sent_at.map_or(0, |t| (Utc::now() - t).num_days()),
        }),
        meeting: next.is_some(),
    });
    let threads = threads::Entity::find().filter(threads::Column::DealId.eq(id)).order_by_desc(threads::Column::TouchedAt).limit(10);
    Ok(Json(DealPage {
        may_change: me.may_change(row.owner_id),
        deal: views::deals(db, vec![row]).await?.remove(0),
        advice,
        people,
        quote,
        doings: views::doings(db, Condition::all().add(doings::Column::DealId.eq(id))).await?,
        threads: rows(db, threads).await?,
        next,
    }))
}

async fn page(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<DealPage> {
    show(&app.db, &me, id).await
}

/// Takes a deal for changing. A second change of the same deal waits until this one is saved.
pub async fn take(tx: &DatabaseTransaction, me: &Me, id: Uuid) -> Result<deals::Model> {
    let d = deals::Entity::find_by_id(id).lock_exclusive().one(tx).await?.ok_or_else(|| error::missing("deal"))?;
    me.must_own(d.owner_id)?;
    Ok(d)
}

/// Writes down what we did with a deal.
pub async fn write_down(tx: &impl ConnectionTrait, by: Option<Uuid>, d: &deals::Model, kind: DoingKind, text: &str) -> Result<()> {
    books::write_down(tx, Note { kind, account: d.account_id, contact: Some(d.contact_id), deal: Some(d.id), by, text }).await
}

fn check_closes(day: NaiveDate) -> Result<()> {
    if day < today() {
        return Err(error::field("closesOn", "Pick today or a later day."));
    }
    if day > today() + Duration::days(730) {
        return Err(error::field("closesOn", "Pick a day in the next two years."));
    }
    Ok(())
}

fn check_cents(cents: i64) -> Result<()> {
    if (100..=1_000_000_000).contains(&cents) { Ok(()) } else { Err(error::field("cents", "Enter about what it is worth, in euros.")) }
}

#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct NewDeal {
    name: String,
    contact_id: Uuid,
    owner_id: Uuid,
    source: Source,
    /// About what it is worth. A quote makes it exact.
    cents: i64,
    closes_on: NaiveDate,
}

async fn add(State(app): State<App>, me: Me, Body(b): Body<NewDeal>) -> Api<DealPage> {
    let name = check::text(&b.name, "name", "a name for the deal", 80)?;
    check_cents(b.cents)?;
    check_closes(b.closes_on)?;
    me.must_own(b.owner_id)?;
    let tx = app.db.begin().await?;
    books::seller(&tx, b.owner_id).await?;
    let contact = books::contact(&tx, b.contact_id).await.map_err(|_| error::field("contactId", "Pick the person you talk to."))?;
    let row = Statement::from_string(DbBackend::Postgres, "SELECT nextval('deal_numbers')::int AS n");
    let number: i32 = tx.query_one_raw(row).await?.ok_or_else(|| error::missing("number"))?.try_get("", "n")?;
    let now = Utc::now();
    let d = deals::ActiveModel {
        id: Set(Uuid::new_v4()),
        number: Set(number),
        name: Set(name),
        account_id: Set(contact.account_id),
        contact_id: Set(contact.id),
        owner_id: Set(b.owner_id),
        source: Set(b.source),
        stage: Set(Stage::Lead),
        reached: Set(0),
        cents: Set(b.cents),
        closes_on: Set(b.closes_on),
        closed_at: Set(None),
        lost_why: Set(None),
        made_at: Set(now),
        touched_at: Set(now),
    };
    let d = d.insert(&tx).await?;
    write_down(&tx, Some(me.id), &d, DoingKind::Move, &format!("Opened the deal at about {}", eur(d.cents))).await?;
    notify(
        &tx,
        me.id,
        [d.owner_id],
        "A new deal for you",
        &format!("{}, {}", title(&tx, &d).await?, eur(d.cents)),
        &format!("/deals/{}", d.id),
    )
    .await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal, Tag::Contact])).await?;
    tx.commit().await?;
    show(&app.db, &me, d.id).await
}

/// Only what is given is changed.
#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts", optional_fields)]
struct ChangeDeal {
    name: Option<String>,
    closes_on: Option<NaiveDate>,
    cents: Option<i64>,
    owner_id: Option<Uuid>,
}

async fn change(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<ChangeDeal>) -> Api<DealPage> {
    let tx = app.db.begin().await?;
    let was = take(&tx, &me, id).await?;
    if !was.stage.open() {
        return Err(error::conflict("This deal is closed. A manager can open it again."));
    }
    let mut now = was.clone().into_active_model();
    let mut said = Vec::new();
    if let Some(name) = b.name {
        let name = check::text(&name, "name", "a name for the deal", 80)?;
        if name != was.name {
            said.push(format!("Called \"{name}\" now"));
            now.name = Set(name);
        }
    }
    if let Some(day) = b.closes_on.filter(|&d| d != was.closes_on) {
        check_closes(day)?;
        now.closes_on = Set(day);
        said.push(format!("Closing date moved from {} to {}", was.closes_on.format("%-d %b"), day.format("%-d %b")));
    }
    if let Some(cents) = b.cents.filter(|&c| c != was.cents) {
        check_cents(cents)?;
        if latest(&tx, id).await?.is_some() {
            return Err(error::field("cents", "The value comes from the quote. Change it there."));
        }
        now.cents = Set(cents);
        said.push(format!("Value changed from {} to {}", eur(was.cents), eur(cents)));
    }
    if let Some(owner) = b.owner_id.filter(|&o| o != was.owner_id) {
        me.must_manage()?;
        let person = books::seller(&tx, owner).await?;
        now.owner_id = Set(owner);
        said.push(format!("Handed to {}", person.name));
        let text = format!("{}, {}", title(&tx, &was).await?, eur(was.cents));
        notify(&tx, me.id, [owner], "A deal was handed to you", &text, &format!("/deals/{id}")).await?;
    }
    if !said.is_empty() {
        now.update(&tx).await?;
        write_down(&tx, Some(me.id), &was, DoingKind::Move, &said.join(". ")).await?;
        live::tell(&tx, &News::changed(me.id, &[Tag::Deal])).await?;
    }
    tx.commit().await?;
    show(&app.db, &me, id).await
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct MoveDeal {
    /// Where the browser saw it. If somebody else moved it in the meantime, nothing happens.
    from: Stage,
    to: Stage,
    /// Needed when the deal is lost.
    #[ts(optional)]
    why: Option<String>,
}

/// Closes a deal as won, and tells everybody.
pub async fn win(tx: &DatabaseTransaction, me: &Me, was: &deals::Model, cents: i64) -> Result<()> {
    let mut d = was.clone().into_active_model();
    (d.stage, d.reached, d.cents, d.closed_at, d.lost_why) =
        (Set(Stage::Won), Set(Stage::Won.step()), Set(cents), Set(Some(Utc::now())), Set(None));
    d.update(tx).await?;
    write_down(tx, Some(me.id), was, DoingKind::Won, &format!("Won at {}", eur(cents))).await?;
    let everybody = people::Entity::find().all(tx).await?.into_iter().map(|p| p.id);
    notify(tx, me.id, everybody, &format!("{} won {}", me.name, title(tx, was).await?), &eur(cents), &format!("/deals/{}", was.id)).await?;
    live::tell(tx, &News::changed(me.id, &[Tag::Deal, Tag::Contact])).await?;
    Ok(())
}

async fn move_to(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<MoveDeal>) -> Api<DealPage> {
    let tx = app.db.begin().await?;
    let was = take(&tx, &me, id).await?;
    if was.stage != b.from {
        return Err(error::conflict(format!("Somebody else moved this deal. It is at \"{}\" now.", was.stage.label())));
    }
    if b.to == b.from {
        return show(&app.db, &me, id).await;
    }
    if !was.stage.open() {
        me.must_manage()?;
    }
    if b.to == Stage::Won {
        win(&tx, &me, &was, was.cents).await?;
        tx.commit().await?;
        return show(&app.db, &me, id).await;
    }
    let mut d = was.clone().into_active_model();
    (d.stage, d.lost_why, d.closed_at) = (Set(b.to), Set(None), Set(None));
    if b.to == Stage::Lost {
        let why = check::text(&b.why.unwrap_or_default(), "why", "why it was lost", 140)?;
        write_down(&tx, Some(me.id), &was, DoingKind::Lost, &format!("Lost: {why}")).await?;
        (d.lost_why, d.closed_at) = (Set(Some(why)), Set(Some(Utc::now())));
    } else {
        d.reached = Set(Ord::max(was.reached.clamp(0, Stage::Terms.step()), b.to.step()));
        let text = format!("{} to {}", was.stage.label(), b.to.label().to_lowercase());
        write_down(&tx, Some(me.id), &was, DoingKind::Move, &text).await?;
    }
    if was.owner_id != me.id {
        let text = format!("{} moved it to {}", me.name, b.to.label().to_lowercase());
        notify(&tx, me.id, [was.owner_id], &title(&tx, &was).await?, &text, &format!("/deals/{id}")).await?;
    }
    d.update(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal, Tag::Contact])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct SetPerson {
    contact_id: Uuid,
    part: Part,
}

/// Who decides. The whole list is given each time.
async fn set_people(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<Vec<SetPerson>>) -> Api<DealPage> {
    let tx = app.db.begin().await?;
    let d = take(&tx, &me, id).await?;
    if b.len() > 12 {
        return Err(error::field("people", "Use up to 12 people."));
    }
    let known = views::people(&tx, b.iter().map(|p| p.contact_id)).await?;
    if known.len() != b.len() || known.values().any(|c| c.account_id != d.account_id) {
        return Err(error::field("people", "Pick people of this company, each one time."));
    }
    deal_people::Entity::delete_many().filter(deal_people::Column::DealId.eq(id)).exec(&tx).await?;
    if !b.is_empty() {
        let rows = b.iter().map(|p| deal_people::ActiveModel { deal_id: Set(id), contact_id: Set(p.contact_id), part: Set(p.part) });
        deal_people::Entity::insert_many(rows).exec_without_returning(&tx).await?;
    }
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

async fn log(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<NewDoing>) -> Api<DealPage> {
    let text = b.checked()?;
    let tx = app.db.begin().await?;
    let d = take(&tx, &me, id).await?;
    write_down(&tx, Some(me.id), &d, b.kind, &text).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal, Tag::Contact])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

/// A deal that has a quote on its way is at least a proposal.
pub async fn at_least_proposal(tx: &impl ConnectionTrait, was: &deals::Model, cents: i64, state: QuoteState) -> Result<()> {
    let mut d = was.clone().into_active_model();
    d.cents = Set(cents);
    if state == QuoteState::Sent && was.stage.step() < Stage::Proposal.step() {
        (d.stage, d.reached) = (Set(Stage::Proposal), Set(Ord::max(was.reached, Stage::Proposal.step())));
    }
    d.update(tx).await?;
    Ok(())
}
