//! Reads what several parts of the app need: the company, its quarters, how warm people are, and the figures.
use crate::core::figures::{self, Figures, Sale, Seller};
use crate::core::kinds::DoingKind;
use crate::core::quarter::Quarter;
use crate::core::warmth::{self, Touch, Warmth};
use crate::entities::{accounts, company, contacts, deals, doings, people, promises};
use crate::error::{self, Result};
use chrono::{DateTime, NaiveDate, NaiveTime, Utc};
use sea_orm::*;
use std::collections::HashMap;
use uuid::Uuid;

pub fn today() -> NaiveDate {
    Utc::now().date_naive()
}

pub fn midnight(day: NaiveDate) -> DateTime<Utc> {
    day.and_time(NaiveTime::MIN).and_utc()
}

pub async fn company(db: &impl ConnectionTrait) -> Result<company::Model> {
    company::Entity::find_by_id(1).one(db).await?.ok_or_else(|| error::missing("company"))
}

/// The quarter that was asked for, or the one we are in, and the month the business year starts in.
pub async fn quarter(db: &impl ConnectionTrait, starts: Option<NaiveDate>) -> Result<(Quarter, u32)> {
    let first = company(db).await?.year_starts as u32;
    let quarter = match starts {
        Some(day) => Quarter::starting(day, first).ok_or_else(|| error::bad("No quarter starts on this day."))?,
        None => Quarter::of(today(), first),
    };
    Ok((quarter, first))
}

pub async fn contact(db: &impl ConnectionTrait, id: Uuid) -> Result<contacts::Model> {
    contacts::Entity::find_by_id(id).one(db).await?.ok_or_else(|| error::missing("contact"))
}

pub async fn account(db: &impl ConnectionTrait, id: Uuid) -> Result<accounts::Model> {
    accounts::Entity::find_by_id(id).one(db).await?.ok_or_else(|| error::missing("company"))
}

/// Somebody who can own a deal, a contact or a task.
pub async fn seller(db: &impl ConnectionTrait, id: Uuid) -> Result<people::Model> {
    let person = people::Entity::find_by_id(id).one(db).await?.filter(|p| p.quota_cents > 0);
    person.ok_or_else(|| error::field("ownerId", "Pick somebody who sells."))
}

/// How warm these contacts are. Without a list it is everybody.
pub async fn warmth(db: &impl ConnectionTrait, who: Option<Vec<Uuid>>) -> Result<HashMap<Uuid, Warmth>> {
    let rows: Vec<(Uuid, DateTime<Utc>, DoingKind)> = doings::Entity::find()
        .select_only()
        .columns([doings::Column::ContactId, doings::Column::At, doings::Column::Kind])
        .filter(doings::Column::ContactId.is_not_null())
        .filter(doings::Column::Kind.is_in([DoingKind::Call, DoingKind::Meeting, DoingKind::Sent, DoingKind::Got]))
        .apply_if(who, |find, who| find.filter(doings::Column::ContactId.is_in(who)))
        .order_by_asc(doings::Column::At)
        .into_tuple()
        .all(db)
        .await?;
    let mut by_contact: HashMap<Uuid, Vec<Touch>> = HashMap::new();
    for (contact, at, kind) in rows {
        by_contact.entry(contact).or_default().push(Touch { at, kind });
    }
    let now = Utc::now();
    Ok(by_contact.into_iter().map(|(id, touches)| (id, warmth::measure(&touches, now))).collect())
}

/// Takes the warmth of one person out of the map. Somebody nobody ever talked to is cold.
pub fn warmth_of(all: &HashMap<Uuid, Warmth>, id: Uuid) -> Warmth {
    all.get(&id).cloned().unwrap_or_else(|| warmth::measure(&[], Utc::now()))
}

pub fn sale(d: deals::Model) -> Sale {
    Sale {
        owner: d.owner_id,
        source: d.source,
        stage: d.stage,
        reached: d.reached,
        cents: d.cents,
        made_on: d.made_at.date_naive(),
        closes_on: d.closes_on,
        closed_on: d.closed_at.map(|t| t.date_naive()),
    }
}

/// The figures of one quarter, for the team or for one person.
pub async fn figures(db: &impl ConnectionTrait, starts: Option<NaiveDate>, who: Option<Uuid>) -> Result<(Quarter, Figures)> {
    let (quarter, year_starts) = quarter(db, starts).await?;
    let promised: HashMap<Uuid, i64> = promises::Entity::find()
        .filter(promises::Column::StartsOn.eq(quarter.starts))
        .all(db)
        .await?
        .into_iter()
        .map(|p| (p.person_id, p.cents))
        .collect();
    let sellers: Vec<Seller> = people::Entity::find()
        .filter(people::Column::QuotaCents.gt(0))
        .apply_if(who, |find, id| find.filter(people::Column::Id.eq(id)))
        .order_by_asc(people::Column::Name)
        .all(db)
        .await?
        .into_iter()
        .map(|p| Seller { id: p.id, quota: p.quota_cents, promise: promised.get(&p.id).copied() })
        .collect();
    if who.is_some() && sellers.is_empty() {
        return Err(error::missing("person"));
    }
    let sales: Vec<Sale> = deals::Entity::find()
        .apply_if(who, |find, id| find.filter(deals::Column::OwnerId.eq(id)))
        .all(db)
        .await?
        .into_iter()
        .map(sale)
        .collect();
    let heard: Vec<(Uuid, DateTime<Utc>)> = doings::Entity::find()
        .select_only()
        .columns([doings::Column::AccountId, doings::Column::At])
        .filter(doings::Column::Kind.is_in([DoingKind::Got, DoingKind::Call, DoingKind::Meeting]))
        .apply_if(who, |find, id| {
            let mine = accounts::Entity::find().select_only().column(accounts::Column::Id).filter(accounts::Column::OwnerId.eq(id));
            find.filter(doings::Column::AccountId.in_subquery(mine.into_query()))
        })
        .into_tuple()
        .all(db)
        .await?;
    let heard: Vec<(Uuid, NaiveDate)> = heard.into_iter().map(|(who, at)| (who, at.date_naive())).collect();
    Ok((quarter, figures::build(&figures::Input { quarter, year_starts, today: today(), sellers: &sellers, sales: &sales, heard: &heard })))
}

/// What is written down about a customer. The timelines show it and the warmth is counted from it.
pub struct Note<'a> {
    pub kind: DoingKind,
    pub account: Uuid,
    pub contact: Option<Uuid>,
    pub deal: Option<Uuid>,
    /// None when the customer did it.
    pub by: Option<Uuid>,
    pub text: &'a str,
}

pub async fn write_down(tx: &impl ConnectionTrait, n: Note<'_>) -> Result<()> {
    let now = Utc::now();
    let row = doings::ActiveModel {
        id: Set(Uuid::new_v4()),
        at: Set(now),
        kind: Set(n.kind),
        account_id: Set(n.account),
        contact_id: Set(n.contact),
        deal_id: Set(n.deal),
        person_id: Set(n.by),
        text: Set(n.text.into()),
    };
    row.insert(tx).await?;
    if let Some(deal) = n.deal {
        deals::Entity::update_many()
            .col_expr(deals::Column::TouchedAt, sea_query::Expr::value(now))
            .filter(deals::Column::Id.eq(deal))
            .exec(tx)
            .await?;
    }
    Ok(())
}
