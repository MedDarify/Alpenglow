//! One box that finds contacts, companies, deals and mails.
use crate::auth::Me;
use crate::core::kinds::{Stage, Trade};
use crate::core::money::eur;
use crate::entities::{accounts, contacts, deals, threads};
use crate::error::{Api, Query};
use crate::routes::views;
use crate::state::App;
use axum::extract::State;
use axum::routing::get;
use axum::{Json, Router};
use sea_orm::sea_query::{Expr, extension::postgres::PgExpr};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

pub fn routes() -> Router<App> {
    Router::new().route("/search", get(search))
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Hit {
    title: String,
    text: String,
    link: String,
    /// Set for a deal and for a company, so the row can show it.
    stage: Option<Stage>,
    trade: Option<Trade>,
}

#[derive(Default, Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Hits {
    contacts: Vec<Hit>,
    companies: Vec<Hit>,
    deals: Vec<Hit>,
    mails: Vec<Hit>,
}

#[derive(Deserialize)]
struct Words {
    #[serde(default)]
    q: String,
}

fn any(words: &str, columns: &[&str]) -> Condition {
    // The signs % and _ mean "anything" to the database, so they are taken as plain letters.
    let like = format!("%{}%", words.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_"));
    columns.iter().fold(Condition::any(), |all, c| all.add(Expr::cust(String::from(*c)).ilike(&like)))
}

async fn search(State(app): State<App>, _: Me, Query(w): Query<Words>) -> Api<Hits> {
    let q: String = w.q.trim().chars().take(60).collect();
    if q.is_empty() {
        return Ok(Json(Hits::default()));
    }
    let db = &app.db;
    let contacts = contacts::Entity::find().filter(any(&q, &["name", "job", "email"])).order_by_asc(contacts::Column::Name).limit(6);
    let companies = accounts::Entity::find().filter(any(&q, &["name", "city", "country"])).order_by_asc(accounts::Column::Name).limit(5);
    let deals = deals::Entity::find()
        .filter(any(&q, &["name", "number::text", "(SELECT a.name FROM accounts a WHERE a.id = account_id)"]))
        .order_by_desc(Expr::cust("closed_at IS NULL"))
        .order_by_desc(deals::Column::TouchedAt)
        .limit(6);
    let mails = threads::Entity::find().filter(any(&q, &["subject"])).order_by_desc(threads::Column::TouchedAt).limit(4);
    let (contacts, companies, deals, mails) = tokio::try_join!(contacts.all(db), companies.all(db), deals.all(db), mails.all(db))?;
    let who = views::people(db, contacts.iter().map(|c| c.id).chain(mails.iter().map(|m| m.contact_id))).await?;
    let names = views::deal_names(db, deals.iter().map(|d| d.id)).await?;
    let hit = |title, text, link| Hit { title, text, link, stage: None, trade: None };
    Ok(Json(Hits {
        contacts: contacts
            .into_iter()
            .filter_map(|c| Some(hit(c.name, format!("{}, {}", c.job, who.get(&c.id)?.account), format!("/contacts/{}", c.id))))
            .collect(),
        companies: companies
            .into_iter()
            .map(|a| Hit { trade: Some(a.trade), ..hit(a.name, format!("{}, {}", a.city, a.country), format!("/companies/{}", a.id)) })
            .collect(),
        deals: deals
            .into_iter()
            .filter_map(|d| {
                let text = format!("{}, {}", d.stage.label(), eur(d.cents));
                Some(Hit { stage: Some(d.stage), ..hit(names.get(&d.id)?.clone(), text, format!("/deals/{}", d.id)) })
            })
            .collect(),
        mails: mails
            .into_iter()
            .filter_map(|m| Some(hit(m.subject, who.get(&m.contact_id)?.name.clone(), format!("/inbox?mail={}", m.id))))
            .collect(),
    }))
}
