//! The calendar.
use crate::auth::Me;
use crate::books::midnight;
use crate::check;
use crate::core::kinds::{EventKind, Way};
use crate::entities::events;
use crate::error::{self, Api, Body, Path, Query, Result};
use crate::live::{self, News, Tag, notify};
use crate::robot::stop_sequences;
use crate::routes::session::{DONE, Done};
use crate::routes::views::{self, Event};
use crate::state::App;
use axum::extract::State;
use axum::routing::{get, put};
use axum::{Json, Router};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use sea_orm::*;
use serde::Deserialize;
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new().route("/events", get(list).post(add)).route("/events/{id}", put(change).delete(remove))
}

#[derive(Deserialize)]
struct Days {
    from: NaiveDate,
    to: NaiveDate,
}

/// Everybody's events of these days. The browser hides whom one does not want to see.
async fn list(State(app): State<App>, _: Me, Query(d): Query<Days>) -> Api<Vec<Event>> {
    if !(0..=100).contains(&(d.to - d.from).num_days()) {
        return Err(error::bad("Ask for up to 100 days."));
    }
    // One day more on both sides: the day of the browser may start earlier or end later than ours.
    let find = events::Entity::find()
        .filter(events::Column::EndsAt.gt(midnight(d.from) - Duration::days(1)))
        .filter(events::Column::StartsAt.lt(midnight(d.to) + Duration::days(2)));
    Ok(Json(views::events(&app.db, find).await?))
}

#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct SaveEvent {
    title: String,
    kind: EventKind,
    starts_at: DateTime<Utc>,
    ends_at: DateTime<Utc>,
    place: String,
    /// None is the whole team.
    owner_id: Option<Uuid>,
    contact_id: Option<Uuid>,
    deal_id: Option<Uuid>,
}

impl SaveEvent {
    fn into_row(self, me: &Me) -> Result<events::ActiveModel> {
        if self.ends_at <= self.starts_at {
            return Err(error::field("endsAt", "The end has to be after the start."));
        }
        if self.ends_at - self.starts_at > Duration::hours(12) {
            return Err(error::field("endsAt", "Use up to 12 hours."));
        }
        match self.owner_id {
            Some(owner) => me.must_own(owner)?,
            None => me.must_manage()?,
        }
        Ok(events::ActiveModel {
            title: Set(check::text(&self.title, "title", "a title", 80)?),
            kind: Set(self.kind),
            starts_at: Set(self.starts_at),
            ends_at: Set(self.ends_at),
            place: Set(check::maybe(&self.place, "place", 120)?),
            owner_id: Set(self.owner_id),
            contact_id: Set(self.contact_id),
            deal_id: Set(self.deal_id),
            ..Default::default()
        })
    }
}

const NEWS: &[Tag] = &[Tag::Event, Tag::Deal, Tag::Contact];

async fn one(db: &impl ConnectionTrait, id: Uuid) -> Api<Event> {
    views::events(db, events::Entity::find_by_id(id)).await?.pop().map(Json).ok_or_else(|| error::missing("event"))
}

async fn add(State(app): State<App>, me: Me, Body(b): Body<SaveEvent>) -> Api<Event> {
    let (contact, owner, kind) = (b.contact_id, b.owner_id, b.kind);
    let mut row = b.into_row(&me)?;
    let id = Uuid::new_v4();
    row.id = Set(id);
    let tx = app.db.begin().await?;
    let e = row.insert(&tx).await?;
    if let Some(contact) = contact.filter(|_| matches!(kind, EventKind::Call | EventKind::Video | EventKind::Visit)) {
        stop_sequences(&tx, contact, Way::Booked).await?;
    }
    let when = e.starts_at.format("%-d %b, %H:%M UTC").to_string();
    notify(&tx, me.id, owner, &format!("{} planned something for you", me.name), &format!("{}, {when}", e.title), "/calendar").await?;
    live::tell(&tx, &News::changed(me.id, NEWS)).await?;
    tx.commit().await?;
    one(&app.db, id).await
}

async fn take(tx: &DatabaseTransaction, me: &Me, id: Uuid) -> Result<events::Model> {
    let e = events::Entity::find_by_id(id).lock_exclusive().one(tx).await?.ok_or_else(|| error::missing("event"))?;
    match e.owner_id {
        Some(owner) => me.must_own(owner)?,
        None => me.must_manage()?,
    }
    Ok(e)
}

async fn change(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<SaveEvent>) -> Api<Event> {
    let tx = app.db.begin().await?;
    take(&tx, &me, id).await?;
    let mut row = b.into_row(&me)?;
    row.id = Set(id);
    row.update(&tx).await?;
    live::tell(&tx, &News::changed(me.id, NEWS)).await?;
    tx.commit().await?;
    one(&app.db, id).await
}

async fn remove(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<Done> {
    let tx = app.db.begin().await?;
    take(&tx, &me, id).await?.delete(&tx).await?;
    live::tell(&tx, &News::changed(me.id, NEWS)).await?;
    tx.commit().await?;
    Ok(DONE)
}
