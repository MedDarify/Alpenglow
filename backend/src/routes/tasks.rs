//! Things to do.
use crate::auth::Me;
use crate::books;
use crate::check;
use crate::entities::tasks;
use crate::error::{self, Api, Body, Path, Query, Result};
use crate::live::{self, News, Tag, notify};
use crate::routes::figures::Which;
use crate::routes::session::{DONE, Done};
use crate::routes::views::{self, Who};
use crate::state::App;
use axum::extract::State;
use axum::routing::{get, put};
use axum::{Json, Router};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new().route("/tasks", get(list).post(add)).route("/tasks/{id}", put(change).delete(remove))
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct Task {
    id: Uuid,
    text: String,
    due_on: NaiveDate,
    owner_id: Uuid,
    who: Option<Who>,
    deal_id: Option<Uuid>,
    deal: Option<String>,
    done_at: Option<DateTime<Utc>>,
}

async fn rows(db: &impl ConnectionTrait, find: Select<tasks::Entity>) -> Result<Vec<Task>> {
    let found = find.order_by_asc(tasks::Column::DueOn).order_by_asc(tasks::Column::MadeAt).all(db).await?;
    let people = views::people(db, found.iter().filter_map(|t| t.contact_id)).await?;
    let deals = views::deal_names(db, found.iter().filter_map(|t| t.deal_id)).await?;
    Ok(found
        .into_iter()
        .map(|t| Task {
            who: t.contact_id.and_then(|id| people.get(&id).cloned()),
            deal: t.deal_id.and_then(|id| deals.get(&id).cloned()),
            id: t.id,
            text: t.text,
            due_on: t.due_on,
            owner_id: t.owner_id,
            deal_id: t.deal_id,
            done_at: t.done_at,
        })
        .collect())
}

/// What is open, and what was done in the last two weeks.
async fn list(State(app): State<App>, _: Me, Query(w): Query<Which>) -> Api<Vec<Task>> {
    let lately = tasks::Column::DoneAt.gt(Utc::now() - Duration::days(14));
    let find = tasks::Entity::find()
        .filter(tasks::Column::DoneAt.is_null().or(lately))
        .apply_if(w.who, |find, who| find.filter(tasks::Column::OwnerId.eq(who)));
    Ok(Json(rows(&app.db, find).await?))
}

#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct NewTask {
    text: String,
    due_on: NaiveDate,
    owner_id: Uuid,
    #[ts(optional)]
    contact_id: Option<Uuid>,
    #[ts(optional)]
    deal_id: Option<Uuid>,
}

async fn one(db: &impl ConnectionTrait, id: Uuid) -> Api<Task> {
    rows(db, tasks::Entity::find_by_id(id)).await?.pop().map(Json).ok_or_else(|| error::missing("task"))
}

async fn add(State(app): State<App>, me: Me, Body(b): Body<NewTask>) -> Api<Task> {
    let text = check::text(&b.text, "text", "what to do", 140)?;
    me.must_own(b.owner_id)?;
    let tx = app.db.begin().await?;
    if let Some(contact) = b.contact_id {
        books::contact(&tx, contact).await?;
    }
    let row = tasks::ActiveModel {
        id: Set(Uuid::new_v4()),
        text: Set(text),
        due_on: Set(b.due_on),
        owner_id: Set(b.owner_id),
        contact_id: Set(b.contact_id),
        deal_id: Set(b.deal_id),
        done_at: Set(None),
        made_at: Set(Utc::now()),
    };
    let t = row.insert(&tx).await?;
    notify(&tx, me.id, [t.owner_id], &format!("{} gave you a task", me.name), &t.text, "/tasks").await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Task])).await?;
    tx.commit().await?;
    one(&app.db, t.id).await
}

async fn take(tx: &DatabaseTransaction, me: &Me, id: Uuid) -> Result<tasks::Model> {
    let t = tasks::Entity::find_by_id(id).lock_exclusive().one(tx).await?.ok_or_else(|| error::missing("task"))?;
    me.must_own(t.owner_id)?;
    Ok(t)
}

/// Only what is given is changed.
#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts", optional_fields)]
struct ChangeTask {
    text: Option<String>,
    due_on: Option<NaiveDate>,
    done: Option<bool>,
}

async fn change(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<ChangeTask>) -> Api<Task> {
    let tx = app.db.begin().await?;
    let mut t = take(&tx, &me, id).await?.into_active_model();
    if let Some(text) = &b.text {
        t.text = Set(check::text(text, "text", "what to do", 140)?);
    }
    if let Some(day) = b.due_on {
        t.due_on = Set(day);
    }
    if let Some(done) = b.done {
        t.done_at = Set(done.then(Utc::now));
    }
    t.update(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Task])).await?;
    tx.commit().await?;
    one(&app.db, id).await
}

async fn remove(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<Done> {
    let tx = app.db.begin().await?;
    take(&tx, &me, id).await?.delete(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Task])).await?;
    tx.commit().await?;
    Ok(DONE)
}
