//! The companies we sell to. A company is as warm as its warmest person.
use crate::auth::Me;
use crate::books;
use crate::core::kinds::{Stage, Trade};
use crate::core::warmth::{Heat, heat};
use crate::entities::{accounts, contacts, deals, doings};
use crate::error::{self, Api, Path, Result};
use crate::routes::contacts::{Contact, load};
use crate::routes::views::{self, Deal, Doing};
use crate::state::App;
use axum::extract::State;
use axum::routing::get;
use axum::{Json, Router};
use chrono::NaiveDate;
use sea_orm::*;
use serde::Serialize;
use std::collections::HashMap;
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new().route("/accounts", get(list)).route("/accounts/{id}", get(page))
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct Account {
    id: Uuid,
    name: String,
    trade: Trade,
    city: String,
    country: String,
    size: i32,
    owner_id: Uuid,
    made_on: NaiveDate,
    score: i64,
    heat: Heat,
    contacts: i64,
    open_deals: i64,
    open_cents: i64,
    won_cents: i64,
}

async fn all(db: &impl ConnectionTrait, find: Select<accounts::Entity>) -> Result<Vec<Account>> {
    let found = find.order_by_asc(accounts::Column::Name).all(db).await?;
    let ids: Vec<Uuid> = found.iter().map(|a| a.id).collect();
    let people = contacts::Entity::find().filter(contacts::Column::AccountId.is_in(ids.clone())).all(db).await?;
    let warmth = books::warmth(db, Some(people.iter().map(|c| c.id).collect())).await?;
    let mut warmest: HashMap<Uuid, (i64, i64)> = HashMap::new();
    for c in &people {
        let best = warmest.entry(c.account_id).or_default();
        *best = (best.0 + 1, Ord::max(best.1, books::warmth_of(&warmth, c.id).score));
    }
    let mut money: HashMap<Uuid, (i64, i64, i64)> = HashMap::new();
    for d in deals::Entity::find().filter(deals::Column::AccountId.is_in(ids)).all(db).await? {
        let (open, cents, won) = money.entry(d.account_id).or_default();
        match d.stage {
            Stage::Won => *won += d.cents,
            Stage::Lost => {}
            _ => (*open, *cents) = (*open + 1, *cents + d.cents),
        }
    }
    Ok(found
        .into_iter()
        .map(|a| {
            let (contacts, score) = warmest.get(&a.id).copied().unwrap_or_default();
            let (open_deals, open_cents, won_cents) = money.get(&a.id).copied().unwrap_or_default();
            Account {
                id: a.id,
                name: a.name,
                trade: a.trade,
                city: a.city,
                country: a.country,
                size: a.size,
                owner_id: a.owner_id,
                made_on: a.made_at.date_naive(),
                score,
                heat: heat(score),
                contacts,
                open_deals,
                open_cents,
                won_cents,
            }
        })
        .collect())
}

async fn list(State(app): State<App>, _: Me) -> Api<Vec<Account>> {
    Ok(Json(all(&app.db, accounts::Entity::find()).await?))
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct AccountPage {
    account: Account,
    contacts: Vec<Contact>,
    deals: Vec<Deal>,
    doings: Vec<Doing>,
}

async fn page(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<AccountPage> {
    let db = &app.db;
    let account = all(db, accounts::Entity::find_by_id(id)).await?.pop().ok_or_else(|| error::missing("company"))?;
    let deals = deals::Entity::find().filter(deals::Column::AccountId.eq(id)).order_by_desc(deals::Column::TouchedAt).all(db).await?;
    Ok(Json(AccountPage {
        account,
        contacts: load(db, me.id, contacts::Entity::find().filter(contacts::Column::AccountId.eq(id))).await?,
        deals: views::deals(db, deals).await?,
        doings: views::doings(db, Condition::all().add(doings::Column::AccountId.eq(id))).await?,
    }))
}
