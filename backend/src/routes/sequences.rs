//! Rows of mails, calls and tasks that go on by themselves until the person answers.
use crate::auth::Me;
use crate::books::today;
use crate::check;
use crate::core::kinds::{Flow, StepKind, Way};
use crate::core::outreach::working_day;
use crate::entities::{contacts, enrolments, sendings, sequence_steps, sequences};
use crate::error::{self, Api, Body, Path, Result};
use crate::live::{self, News, Tag};
use crate::routes::views::{self, Who};
use crate::state::App;
use axum::extract::State;
use axum::routing::{delete, get, post};
use axum::{Json, Router};
use chrono::{NaiveDate, Utc};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new()
        .route("/sequences", get(list).post(add))
        .route("/sequences/{id}", get(page).put(change))
        .route("/sequences/{id}/people", post(enrol))
        .route("/sequences/{id}/people/{contact}", delete(take_out))
}

/// How many mails went out, were opened and were answered.
#[derive(Clone, Copy, Default, Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Tally {
    sent: i64,
    opened: i64,
    answered: i64,
}

impl Tally {
    fn of<'a>(all: impl Iterator<Item = &'a sendings::Model>) -> Self {
        all.fold(Self::default(), |t, s| Self {
            sent: t.sent + 1,
            opened: t.opened + i64::from(s.opened_at.is_some()),
            answered: t.answered + i64::from(s.answered_at.is_some()),
        })
    }
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct Sequence {
    id: Uuid,
    name: String,
    owner_id: Uuid,
    state: Flow,
    steps: i64,
    /// Working days from the first step to the last.
    days: i32,
    people: i64,
    running: i64,
    answered: i64,
    booked: i64,
    mails: Tally,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct SequenceStep {
    id: Uuid,
    day: i32,
    kind: StepKind,
    title: String,
    title_b: Option<String>,
    text: String,
    /// People whose next step this is.
    waiting: i64,
    all: Tally,
    /// The same for each of the two subjects.
    a: Tally,
    b: Tally,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct Enrolled {
    who: Who,
    state: Way,
    done: i32,
    started_on: NaiveDate,
    /// The day of the next step.
    next_on: Option<NaiveDate>,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct SequencePage {
    sequence: Sequence,
    steps: Vec<SequenceStep>,
    people: Vec<Enrolled>,
    may_change: bool,
}

struct Parts {
    steps: Vec<sequence_steps::Model>,
    people: Vec<enrolments::Model>,
    sent: Vec<sendings::Model>,
}

async fn parts(db: &impl ConnectionTrait, id: Uuid) -> Result<Parts> {
    let steps = sequence_steps::Entity::find()
        .filter(sequence_steps::Column::SequenceId.eq(id))
        .order_by_asc(sequence_steps::Column::Place)
        .all(db)
        .await?;
    let people = enrolments::Entity::find()
        .filter(enrolments::Column::SequenceId.eq(id))
        .order_by_desc(enrolments::Column::ChangedAt)
        .all(db)
        .await?;
    let sent = sendings::Entity::find().filter(sendings::Column::StepId.is_in(steps.iter().map(|s| s.id))).all(db).await?;
    Ok(Parts { steps, people, sent })
}

fn sum_up(s: sequences::Model, p: &Parts) -> Sequence {
    let count = |way: Way| p.people.iter().filter(|e| e.state == way).count() as i64;
    let mails: HashSet<Uuid> = p.steps.iter().filter(|s| s.kind == StepKind::Email).map(|s| s.id).collect();
    Sequence {
        id: s.id,
        name: s.name,
        owner_id: s.owner_id,
        state: s.state,
        steps: p.steps.len() as i64,
        days: p.steps.last().map_or(0, |s| s.day),
        people: p.people.len() as i64,
        running: count(Way::Running),
        answered: count(Way::Answered) + count(Way::Booked),
        booked: count(Way::Booked),
        mails: Tally::of(p.sent.iter().filter(|s| mails.contains(&s.step_id))),
    }
}

async fn list(State(app): State<App>, _: Me) -> Api<Vec<Sequence>> {
    let mut all = Vec::new();
    for s in sequences::Entity::find().order_by_asc(sequences::Column::MadeAt).all(&app.db).await? {
        let parts = parts(&app.db, s.id).await?;
        all.push(sum_up(s, &parts));
    }
    Ok(Json(all))
}

async fn show(db: &impl ConnectionTrait, me: &Me, id: Uuid) -> Api<SequencePage> {
    let s = sequences::Entity::find_by_id(id).one(db).await?.ok_or_else(|| error::missing("sequence"))?;
    let p = parts(db, id).await?;
    let who = views::people(db, p.people.iter().map(|e| e.contact_id)).await?;
    let steps = p
        .steps
        .iter()
        .map(|s| {
            let sent = || p.sent.iter().filter(|m| m.step_id == s.id);
            SequenceStep {
                id: s.id,
                day: s.day,
                kind: s.kind,
                title: s.title.clone(),
                title_b: s.title_b.clone(),
                text: s.text.clone(),
                waiting: p.people.iter().filter(|e| e.state == Way::Running && e.done == s.place).count() as i64,
                all: Tally::of(sent()),
                a: Tally::of(sent().filter(|m| !m.variant_b)),
                b: Tally::of(sent().filter(|m| m.variant_b)),
            }
        })
        .collect();
    let next = |e: &enrolments::Model| {
        let step = p.steps.get(e.done as usize).filter(|_| e.state == Way::Running)?;
        Some(Ord::max(working_day(e.started_on, step.day), today()))
    };
    let people = p
        .people
        .iter()
        .filter_map(|e| {
            Some(Enrolled {
                who: who.get(&e.contact_id)?.clone(),
                state: e.state,
                done: e.done,
                started_on: e.started_on,
                next_on: next(e),
            })
        })
        .collect();
    Ok(Json(SequencePage { may_change: me.may_change(s.owner_id), steps, people, sequence: sum_up(s, &p) }))
}

async fn page(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<SequencePage> {
    show(&app.db, &me, id).await
}

async fn take(tx: &DatabaseTransaction, me: &Me, id: Uuid) -> Result<sequences::Model> {
    let s = sequences::Entity::find_by_id(id).lock_exclusive().one(tx).await?.ok_or_else(|| error::missing("sequence"))?;
    me.must_own(s.owner_id)?;
    Ok(s)
}

#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct NewStep {
    day: i32,
    kind: StepKind,
    title: String,
    title_b: Option<String>,
    text: String,
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct NewSequence {
    name: String,
    steps: Vec<NewStep>,
}

async fn add(State(app): State<App>, me: Me, Body(b): Body<NewSequence>) -> Api<SequencePage> {
    let name = check::text(&b.name, "name", "a name", 60)?;
    if !(1..=12).contains(&b.steps.len()) {
        return Err(error::field("steps", "Use between 1 and 12 steps."));
    }
    let id = Uuid::new_v4();
    let mut rows = Vec::new();
    for (place, s) in b.steps.iter().enumerate() {
        if !(0..=90).contains(&s.day) || place.checked_sub(1).is_some_and(|p| b.steps[p].day >= s.day) {
            return Err(error::field("steps", "Each step has to be on a later day than the one before, up to day 90."));
        }
        let mail = s.kind == StepKind::Email;
        let title_b = check::maybe(s.title_b.as_deref().unwrap_or_default(), "steps", 120)?;
        rows.push(sequence_steps::ActiveModel {
            id: Set(Uuid::new_v4()),
            sequence_id: Set(id),
            place: Set(place as i32),
            day: Set(s.day),
            kind: Set(s.kind),
            title: Set(check::text(&s.title, "steps", "a title for every step", 120)?),
            title_b: Set(Some(title_b).filter(|t| mail && !t.is_empty())),
            text: Set(if mail {
                check::text(&s.text, "steps", "the text of every mail", 4_000)?
            } else {
                check::maybe(&s.text, "steps", 4_000)?
            }),
        });
    }
    let tx = app.db.begin().await?;
    if sequences::Entity::find().filter(sequences::Column::Name.eq(&name)).one(&tx).await?.is_some() {
        return Err(error::field("name", "There is a sequence with this name."));
    }
    let row =
        sequences::ActiveModel { id: Set(id), name: Set(name), owner_id: Set(me.id), state: Set(Flow::Active), made_at: Set(Utc::now()) };
    row.insert(&tx).await?;
    sequence_steps::Entity::insert_many(rows).exec_without_returning(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Sequence])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct SetFlow {
    state: Flow,
}

/// Starts or stops a sequence. While it is stopped, nobody gets the next step.
async fn change(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<SetFlow>) -> Api<SequencePage> {
    let tx = app.db.begin().await?;
    let mut s = take(&tx, &me, id).await?.into_active_model();
    s.state = Set(b.state);
    s.update(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Sequence])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct Enrol {
    contact_ids: Vec<Uuid>,
}

async fn enrol(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<Enrol>) -> Api<SequencePage> {
    if !(1..=100).contains(&b.contact_ids.len()) {
        return Err(error::field("contactIds", "Pick between 1 and 100 people."));
    }
    let tx = app.db.begin().await?;
    take(&tx, &me, id).await?;
    let known: HashSet<Uuid> = contacts::Entity::find()
        .filter(contacts::Column::Id.is_in(b.contact_ids.iter().copied()))
        .all(&tx)
        .await?
        .into_iter()
        .map(|c| c.id)
        .collect();
    let rows: Vec<_> = known
        .into_iter()
        .map(|contact| enrolments::ActiveModel {
            id: Set(Uuid::new_v4()),
            sequence_id: Set(id),
            contact_id: Set(contact),
            started_on: Set(today()),
            done: Set(0),
            state: Set(Way::Running),
            changed_at: Set(Utc::now()),
        })
        .collect();
    if rows.is_empty() {
        return Err(error::missing("contact"));
    }
    // Who is in it already stays where they are.
    let twice = sea_query::OnConflict::columns([enrolments::Column::SequenceId, enrolments::Column::ContactId]).do_nothing().to_owned();
    enrolments::Entity::insert_many(rows).on_conflict(twice).exec_without_returning(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Sequence])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

async fn take_out(State(app): State<App>, me: Me, Path((id, contact)): Path<(Uuid, Uuid)>) -> Api<SequencePage> {
    let tx = app.db.begin().await?;
    take(&tx, &me, id).await?;
    let e = enrolments::Entity::find()
        .filter(enrolments::Column::SequenceId.eq(id))
        .filter(enrolments::Column::ContactId.eq(contact))
        .filter(enrolments::Column::State.eq(Way::Running))
        .one(&tx)
        .await?;
    let mut e = e.ok_or_else(|| error::conflict("This person is not in the sequence any more."))?.into_active_model();
    (e.state, e.changed_at) = (Set(Way::Left), Set(Utc::now()));
    e.update(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Sequence])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}
