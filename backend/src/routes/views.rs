//! What several pages show: a person at a customer, a deal, an event, and what happened.
use crate::books::{self, today};
use crate::core::kinds::{DoingKind, EventKind, QuoteState, Source, Stage, Trade};
use crate::entities::{accounts, contacts, deals, doings, events, quotes};
use crate::error::Result;
use chrono::{DateTime, NaiveDate, Utc};
use sea_orm::*;
use serde::Serialize;
use std::collections::HashMap;
use ts_rs::TS;
use uuid::Uuid;

/// Somebody at a customer, in one line.
#[derive(Clone, Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Who {
    pub id: Uuid,
    pub name: String,
    pub job: String,
    pub email: String,
    pub account_id: Uuid,
    pub account: String,
}

/// The people behind these numbers, by id.
pub async fn people(db: &impl ConnectionTrait, ids: impl IntoIterator<Item = Uuid>) -> Result<HashMap<Uuid, Who>> {
    let found = contacts::Entity::find().filter(contacts::Column::Id.is_in(ids)).all(db).await?;
    let names = account_names(db, found.iter().map(|c| c.account_id)).await?;
    Ok(found
        .into_iter()
        .map(|c| {
            let account = names.get(&c.account_id).map(|a| a.name.clone()).unwrap_or_default();
            (c.id, Who { id: c.id, name: c.name, job: c.job, email: c.email, account_id: c.account_id, account })
        })
        .collect())
}

pub async fn account_names(db: &impl ConnectionTrait, ids: impl IntoIterator<Item = Uuid>) -> Result<HashMap<Uuid, accounts::Model>> {
    let found = accounts::Entity::find().filter(accounts::Column::Id.is_in(ids)).all(db).await?;
    Ok(found.into_iter().map(|a| (a.id, a)).collect())
}

#[derive(Clone, Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Deal {
    pub id: Uuid,
    pub number: i32,
    pub name: String,
    pub account_id: Uuid,
    pub account: String,
    pub trade: Trade,
    pub contact_id: Uuid,
    pub contact: String,
    pub owner_id: Uuid,
    pub source: Source,
    pub stage: Stage,
    pub cents: i64,
    /// The part the forecast counts on.
    pub weighted: i64,
    pub closes_on: NaiveDate,
    pub closed_on: Option<NaiveDate>,
    pub lost_why: Option<String>,
    pub made_on: NaiveDate,
    /// Days since something happened here.
    pub quiet: i64,
    /// Open, and the closing date is over.
    pub late: bool,
    /// How warm the contact is.
    pub warmth: i64,
    /// Where the latest quote is, if there is one.
    pub quote: Option<QuoteState>,
}

pub async fn deals(db: &impl ConnectionTrait, rows: Vec<deals::Model>) -> Result<Vec<Deal>> {
    if rows.is_empty() {
        return Ok(vec![]);
    }
    let contacts: Vec<Uuid> = rows.iter().map(|d| d.contact_id).collect();
    let accounts = account_names(db, rows.iter().map(|d| d.account_id)).await?;
    let people = people(db, contacts.iter().copied()).await?;
    let warmth = books::warmth(db, Some(contacts)).await?;
    let quotes: HashMap<Uuid, QuoteState> = quotes::Entity::find()
        .filter(quotes::Column::DealId.is_in(rows.iter().map(|d| d.id)))
        .filter(quotes::Column::State.ne(QuoteState::Old))
        .all(db)
        .await?
        .into_iter()
        .map(|q| (q.deal_id, q.state))
        .collect();
    Ok(rows
        .into_iter()
        .map(|d| Deal {
            account: accounts.get(&d.account_id).map(|a| a.name.clone()).unwrap_or_default(),
            trade: accounts.get(&d.account_id).map_or(Trade::Office, |a| a.trade),
            contact: people.get(&d.contact_id).map(|p| p.name.clone()).unwrap_or_default(),
            weighted: d.stage.weighted(d.cents),
            closed_on: d.closed_at.map(|t| t.date_naive()),
            made_on: d.made_at.date_naive(),
            quiet: if d.stage.open() { (Utc::now() - d.touched_at).num_days() } else { 0 },
            late: d.stage.open() && d.closes_on < today(),
            warmth: books::warmth_of(&warmth, d.contact_id).score,
            quote: quotes.get(&d.id).copied(),
            id: d.id,
            number: d.number,
            name: d.name,
            account_id: d.account_id,
            contact_id: d.contact_id,
            owner_id: d.owner_id,
            source: d.source,
            stage: d.stage,
            cents: d.cents,
            closes_on: d.closes_on,
            lost_why: d.lost_why,
        })
        .collect())
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Doing {
    pub id: Uuid,
    pub at: DateTime<Utc>,
    pub kind: DoingKind,
    /// None when the customer did it.
    pub person_id: Option<Uuid>,
    pub contact: Option<String>,
    pub deal_id: Option<Uuid>,
    pub deal: Option<String>,
    pub text: String,
}

/// The latest things that happened, the newest first.
pub async fn doings(db: &impl ConnectionTrait, about: Condition) -> Result<Vec<Doing>> {
    let rows = doings::Entity::find().filter(about).order_by_desc(doings::Column::At).limit(60).all(db).await?;
    let people = people(db, rows.iter().filter_map(|d| d.contact_id)).await?;
    let deals = deal_names(db, rows.iter().filter_map(|d| d.deal_id)).await?;
    Ok(rows
        .into_iter()
        .map(|d| Doing {
            contact: d.contact_id.and_then(|id| people.get(&id)).map(|p| p.name.clone()),
            deal: d.deal_id.and_then(|id| deals.get(&id).cloned()),
            id: d.id,
            at: d.at,
            kind: d.kind,
            person_id: d.person_id,
            deal_id: d.deal_id,
            text: d.text,
        })
        .collect())
}

/// "Casa Verde, Rooftop bar", by the id of the deal.
pub async fn deal_names(db: &impl ConnectionTrait, ids: impl IntoIterator<Item = Uuid>) -> Result<HashMap<Uuid, String>> {
    let found = deals::Entity::find().filter(deals::Column::Id.is_in(ids)).all(db).await?;
    let accounts = account_names(db, found.iter().map(|d| d.account_id)).await?;
    Ok(found.into_iter().filter_map(|d| Some((d.id, format!("{}, {}", accounts.get(&d.account_id)?.name, d.name)))).collect())
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Event {
    pub id: Uuid,
    pub title: String,
    pub kind: EventKind,
    pub starts_at: DateTime<Utc>,
    pub ends_at: DateTime<Utc>,
    pub place: String,
    /// None is the whole team.
    pub owner_id: Option<Uuid>,
    pub contact: Option<Who>,
    pub deal_id: Option<Uuid>,
    pub deal: Option<String>,
}

pub async fn events(db: &impl ConnectionTrait, find: Select<events::Entity>) -> Result<Vec<Event>> {
    let rows = find.order_by_asc(events::Column::StartsAt).all(db).await?;
    let people = people(db, rows.iter().filter_map(|e| e.contact_id)).await?;
    let deals = deal_names(db, rows.iter().filter_map(|e| e.deal_id)).await?;
    Ok(rows
        .into_iter()
        .map(|e| Event {
            contact: e.contact_id.and_then(|id| people.get(&id).cloned()),
            deal: e.deal_id.and_then(|id| deals.get(&id).cloned()),
            id: e.id,
            title: e.title,
            kind: e.kind,
            starts_at: e.starts_at,
            ends_at: e.ends_at,
            place: e.place,
            owner_id: e.owner_id,
            deal_id: e.deal_id,
        })
        .collect())
}

/// The next event that is not over yet.
pub async fn next_event(db: &impl ConnectionTrait, about: Condition) -> Result<Option<Event>> {
    let next = events::Entity::find().filter(about).filter(events::Column::EndsAt.gt(Utc::now())).order_by_asc(events::Column::StartsAt);
    Ok(events(db, next.limit(1)).await?.pop())
}
