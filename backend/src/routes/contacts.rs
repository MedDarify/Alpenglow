//! The people at our customers, how warm they are, and all that was said.
use crate::auth::Me;
use crate::books::{self, Note, today};
use crate::check;
use crate::core::kinds::{DoingKind, Stage, Trade};
use crate::core::warmth::Warmth;
use crate::entities::{accounts, contacts, deals, doings, events, follows, threads};
use crate::error::{self, Api, Body, Path, Result};
use crate::live::{self, News, Tag, notify};
use crate::routes::mail::{Thread, rows};
use crate::routes::views::{self, Deal, Doing, Event};
use crate::state::App;
use axum::extract::State;
use axum::routing::{get, post, put};
use axum::{Json, Router};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new()
        .route("/contacts", get(list).post(add))
        .route("/contacts/{id}", get(page).put(change))
        .route("/contacts/{id}/follow", put(follow))
        .route("/contacts/{id}/doings", post(log))
}

#[derive(Clone, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Contact {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub phone: String,
    pub job: String,
    pub zone: String,
    pub tags: Vec<String>,
    pub owner_id: Uuid,
    pub account_id: Uuid,
    pub account: String,
    pub trade: Trade,
    pub city: String,
    pub country: String,
    pub warmth: Warmth,
    pub open_deals: i64,
    pub open_cents: i64,
    pub following: bool,
    pub made_on: NaiveDate,
}

/// Contacts with all that belongs to them, by name.
pub async fn load(db: &impl ConnectionTrait, me: Uuid, find: Select<contacts::Entity>) -> Result<Vec<Contact>> {
    let found = find.order_by_asc(contacts::Column::Name).all(db).await?;
    let ids: Vec<Uuid> = found.iter().map(|c| c.id).collect();
    let accounts = views::account_names(db, found.iter().map(|c| c.account_id)).await?;
    let warmth = books::warmth(db, Some(ids.clone())).await?;
    let mut open: HashMap<Uuid, (i64, i64)> = HashMap::new();
    let deals =
        deals::Entity::find().filter(deals::Column::ContactId.is_in(ids)).filter(deals::Column::Stage.is_in(Stage::OPEN)).all(db).await?;
    for d in deals {
        let sum = open.entry(d.contact_id).or_default();
        *sum = (sum.0 + 1, sum.1 + d.cents);
    }
    let mine: HashSet<Uuid> =
        follows::Entity::find().filter(follows::Column::PersonId.eq(me)).all(db).await?.into_iter().map(|f| f.contact_id).collect();
    Ok(found
        .into_iter()
        .filter_map(|c| {
            let a = accounts.get(&c.account_id)?;
            let (open_deals, open_cents) = open.get(&c.id).copied().unwrap_or_default();
            Some(Contact {
                account: a.name.clone(),
                trade: a.trade,
                city: a.city.clone(),
                country: a.country.clone(),
                warmth: books::warmth_of(&warmth, c.id),
                open_deals,
                open_cents,
                following: mine.contains(&c.id),
                made_on: c.made_at.date_naive(),
                tags: serde_json::from_value(c.tags).unwrap_or_default(),
                id: c.id,
                name: c.name,
                email: c.email,
                phone: c.phone,
                job: c.job,
                zone: c.zone,
                owner_id: c.owner_id,
                account_id: c.account_id,
            })
        })
        .collect())
}

async fn list(State(app): State<App>, me: Me) -> Api<Vec<Contact>> {
    Ok(Json(load(&app.db, me.id, contacts::Entity::find()).await?))
}

/// One week of talking with somebody.
#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Engaged {
    starts: NaiveDate,
    got: i64,
    sent: i64,
    talks: i64,
}

fn weeks(touches: &[(DateTime<Utc>, DoingKind)]) -> Vec<Engaged> {
    let count = |from: NaiveDate, kinds: &[DoingKind]| {
        touches.iter().filter(|(at, kind)| kinds.contains(kind) && (0..7).contains(&(at.date_naive() - from).num_days())).count() as i64
    };
    (0..12)
        .rev()
        .map(|w| today() - Duration::days(w * 7 + 6))
        .map(|starts| Engaged {
            starts,
            got: count(starts, &[DoingKind::Got]),
            sent: count(starts, &[DoingKind::Sent]),
            talks: count(starts, &[DoingKind::Call, DoingKind::Meeting]),
        })
        .collect()
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct ContactPage {
    contact: Contact,
    weeks: Vec<Engaged>,
    /// All they ever bought.
    won_cents: i64,
    deals: Vec<Deal>,
    threads: Vec<Thread>,
    doings: Vec<Doing>,
    next: Option<Event>,
    may_change: bool,
}

async fn show(db: &impl ConnectionTrait, me: &Me, id: Uuid) -> Api<ContactPage> {
    let contact = load(db, me.id, contacts::Entity::find_by_id(id)).await?.pop().ok_or_else(|| error::missing("contact"))?;
    let touches: Vec<(DateTime<Utc>, DoingKind)> = doings::Entity::find()
        .select_only()
        .columns([doings::Column::At, doings::Column::Kind])
        .filter(doings::Column::ContactId.eq(id))
        .filter(doings::Column::At.gt(Utc::now() - Duration::days(90)))
        .into_tuple()
        .all(db)
        .await?;
    let deals = deals::Entity::find().filter(deals::Column::ContactId.eq(id)).order_by_desc(deals::Column::TouchedAt).all(db).await?;
    let threads = threads::Entity::find().filter(threads::Column::ContactId.eq(id)).order_by_desc(threads::Column::TouchedAt);
    Ok(Json(ContactPage {
        weeks: weeks(&touches),
        won_cents: deals.iter().filter(|d| d.stage == Stage::Won).map(|d| d.cents).sum(),
        deals: views::deals(db, deals).await?,
        threads: rows(db, threads.limit(20)).await?,
        doings: views::doings(db, Condition::all().add(doings::Column::ContactId.eq(id))).await?,
        next: views::next_event(db, Condition::all().add(events::Column::ContactId.eq(id))).await?,
        may_change: me.may_change(contact.owner_id),
        contact,
    }))
}

async fn page(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<ContactPage> {
    show(&app.db, &me, id).await
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct NewAccount {
    name: String,
    trade: Trade,
    city: String,
    country: String,
    size: i32,
}

#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct SaveContact {
    name: String,
    email: String,
    phone: String,
    job: String,
    zone: String,
    tags: Vec<String>,
    owner_id: Uuid,
    /// A company we know, or a new one. Only read when the contact is new.
    #[ts(optional)]
    account_id: Option<Uuid>,
    #[ts(optional)]
    account: Option<NewAccount>,
}

impl SaveContact {
    fn into_row(self) -> Result<contacts::ActiveModel> {
        if !self.zone.contains('/') || self.zone.len() > 60 {
            return Err(error::field("zone", "Pick a time zone."));
        }
        let mut tags = Vec::new();
        for tag in &self.tags {
            let tag = check::text(tag, "tags", "a word", 24)?;
            if !tags.contains(&tag) {
                tags.push(tag);
            }
        }
        if tags.len() > 6 {
            return Err(error::field("tags", "Use up to 6 tags."));
        }
        Ok(contacts::ActiveModel {
            name: Set(check::text(&self.name, "name", "a name", 80)?),
            email: Set(check::email(&self.email)?),
            phone: Set(check::maybe(&self.phone, "phone", 40)?),
            job: Set(check::text(&self.job, "job", "what they do", 80)?),
            zone: Set(self.zone),
            tags: Set(tags.into()),
            owner_id: Set(self.owner_id),
            ..Default::default()
        })
    }
}

async fn same_email(tx: &impl ConnectionTrait, row: &contacts::ActiveModel, id: Uuid) -> Result<()> {
    let twin = contacts::Entity::find()
        .filter(contacts::Column::Email.eq(row.email.clone().unwrap()))
        .filter(contacts::Column::Id.ne(id))
        .one(tx)
        .await?;
    match twin {
        Some(c) => Err(error::field("email", format!("{} has this email already.", c.name))),
        None => Ok(()),
    }
}

async fn add(State(app): State<App>, me: Me, Body(mut b): Body<SaveContact>) -> Api<ContactPage> {
    let (known, new) = (b.account_id.take(), b.account.take());
    let owner = b.owner_id;
    let mut row = b.into_row()?;
    me.must_own(owner)?;
    let tx = app.db.begin().await?;
    books::seller(&tx, owner).await?;
    let id = Uuid::new_v4();
    same_email(&tx, &row, id).await?;
    let now = Utc::now();
    let account = match (known, new) {
        (Some(id), _) => books::account(&tx, id).await?,
        (None, Some(a)) => {
            if !(1..=100_000).contains(&a.size) {
                return Err(error::field("size", "Enter how many people are there."));
            }
            let name = check::text(&a.name, "account", "the name of the company", 80)?;
            if accounts::Entity::find().filter(accounts::Column::Name.eq(&name)).one(&tx).await?.is_some() {
                return Err(error::field("account", "We know this company already. Pick it from the list."));
            }
            let new = accounts::ActiveModel {
                id: Set(Uuid::new_v4()),
                name: Set(name),
                trade: Set(a.trade),
                city: Set(check::text(&a.city, "city", "a town", 60)?),
                country: Set(check::text(&a.country, "country", "a country", 60)?),
                size: Set(a.size),
                owner_id: Set(owner),
                made_at: Set(now),
            };
            new.insert(&tx).await?
        }
        _ => return Err(error::field("account", "Pick a company.")),
    };
    (row.id, row.account_id, row.made_at) = (Set(id), Set(account.id), Set(now));
    let contact = row.insert(&tx).await?;
    let link = format!("/contacts/{id}");
    notify(&tx, me.id, [owner], "A new contact for you", &format!("{}, {}", contact.name, account.name), &link).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Contact])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

async fn change(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<SaveContact>) -> Api<ContactPage> {
    let tx = app.db.begin().await?;
    let was = contacts::Entity::find_by_id(id).lock_exclusive().one(&tx).await?.ok_or_else(|| error::missing("contact"))?;
    me.must_own(was.owner_id)?;
    if b.owner_id != was.owner_id {
        me.must_manage()?;
        books::seller(&tx, b.owner_id).await?;
        let link = format!("/contacts/{id}");
        notify(&tx, me.id, [b.owner_id], "A contact was handed to you", &was.name, &link).await?;
    }
    let mut row = b.into_row()?;
    same_email(&tx, &row, id).await?;
    row.id = Set(id);
    row.update(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Contact])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Follow {
    on: bool,
}

/// Who follows a contact hears when they write.
async fn follow(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<Follow>) -> Api<ContactPage> {
    books::contact(&app.db, id).await?;
    if b.on {
        let row = follows::ActiveModel { person_id: Set(me.id), contact_id: Set(id) };
        let twice = sea_query::OnConflict::columns([follows::Column::PersonId, follows::Column::ContactId]).do_nothing().to_owned();
        follows::Entity::insert(row).on_conflict(twice).exec_without_returning(&app.db).await?;
    } else {
        follows::Entity::delete_by_id((me.id, id)).exec(&app.db).await?;
    }
    show(&app.db, &me, id).await
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct NewDoing {
    pub kind: DoingKind,
    pub text: String,
}

impl NewDoing {
    /// People write down calls, meetings and notes. The rest is written down by the server.
    pub fn checked(&self) -> Result<String> {
        if !matches!(self.kind, DoingKind::Call | DoingKind::Meeting | DoingKind::Note) {
            return Err(error::bad("Pick a call, a meeting or a note."));
        }
        check::text(&self.text, "text", "what happened", 500)
    }
}

async fn log(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<NewDoing>) -> Api<ContactPage> {
    let text = b.checked()?;
    let tx = app.db.begin().await?;
    let c = books::contact(&tx, id).await?;
    me.must_own(c.owner_id)?;
    books::write_down(&tx, Note { kind: b.kind, account: c.account_id, contact: Some(id), deal: None, by: Some(me.id), text: &text })
        .await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Contact, Tag::Deal])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}
