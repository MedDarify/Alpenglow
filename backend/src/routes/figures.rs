//! The numbers of a quarter, and what everybody promises for it.
use crate::auth::Me;
use crate::books;
use crate::check;
use crate::core::figures::Figures;
use crate::entities::promises;
use crate::error::{self, Api, Body, Query};
use crate::live::{self, News, Tag};
use crate::routes::session::Term;
use crate::state::App;
use axum::extract::State;
use axum::routing::{get, put};
use axum::{Json, Router};
use chrono::{DateTime, NaiveDate, Utc};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new().route("/figures", get(show)).route("/promise", put(promise))
}

/// The filters above the pages: a quarter by its first day, and one person.
#[derive(Deserialize)]
pub struct Which {
    pub quarter: Option<NaiveDate>,
    pub who: Option<Uuid>,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct Promise {
    person_id: Uuid,
    cents: i64,
    note: String,
    at: DateTime<Utc>,
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct FiguresPage {
    term: Term,
    figures: Figures,
    promises: Vec<Promise>,
}

async fn show(State(app): State<App>, _: Me, Query(w): Query<Which>) -> Api<FiguresPage> {
    let (quarter, figures) = books::figures(&app.db, w.quarter, w.who).await?;
    let promises = promises::Entity::find()
        .filter(promises::Column::StartsOn.eq(quarter.starts))
        .apply_if(w.who, |find, who| find.filter(promises::Column::PersonId.eq(who)))
        .order_by_desc(promises::Column::At)
        .all(&app.db)
        .await?;
    let promises = promises.into_iter().map(|p| Promise { person_id: p.person_id, cents: p.cents, note: p.note, at: p.at }).collect();
    Ok(Json(FiguresPage { term: quarter.into(), figures, promises }))
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct NewPromise {
    cents: i64,
    note: String,
}

/// What somebody says this quarter will bring them.
async fn promise(State(app): State<App>, me: Me, Body(b): Body<NewPromise>) -> Api<FiguresPage> {
    if me.quota_cents == 0 {
        return Err(error::bad("Only people who sell can promise a number."));
    }
    if !(0..=10_000_000_000).contains(&b.cents) {
        return Err(error::field("cents", "Enter a sum in euros."));
    }
    let note = check::maybe(&b.note, "note", 200)?;
    let (quarter, _) = books::quarter(&app.db, None).await?;
    let tx = app.db.begin().await?;
    let row = promises::ActiveModel {
        person_id: Set(me.id),
        starts_on: Set(quarter.starts),
        cents: Set(b.cents),
        note: Set(note),
        at: Set(Utc::now()),
    };
    let again = sea_query::OnConflict::columns([promises::Column::PersonId, promises::Column::StartsOn])
        .update_columns([promises::Column::Cents, promises::Column::Note, promises::Column::At])
        .to_owned();
    promises::Entity::insert(row).on_conflict(again).exec_without_returning(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Promise])).await?;
    tx.commit().await?;
    show(State(app), me, Query(Which { quarter: None, who: None })).await
}
