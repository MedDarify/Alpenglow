//! The web side. Each file is one part of the app.
use crate::error;
use crate::state::App;
use axum::Router;
use axum::extract::State;
use axum::http::{HeaderValue, header};
use axum::routing::get;
use sea_orm::ConnectionTrait;
use tower_http::trace::TraceLayer;

mod accounts;
mod contacts;
mod deals;
mod events;
mod figures;
pub mod mail;
mod notices;
mod quotes;
mod search;
mod sequences;
pub mod session;
mod tasks;
mod views;

pub fn all(app: App) -> Router {
    let api = Router::new()
        // Kubernetes asks both: is it alive, and may people be sent here?
        .route("/health", get(|| async { "ok" }))
        .route("/ready", get(ready))
        .merge(session::routes())
        .merge(figures::routes())
        .merge(contacts::routes())
        .merge(accounts::routes())
        .merge(deals::routes())
        .merge(quotes::routes())
        .merge(mail::routes())
        .merge(sequences::routes())
        .merge(events::routes())
        .merge(tasks::routes())
        .merge(search::routes())
        .merge(notices::routes())
        .fallback(|| async { error::missing("page") })
        .layer(axum::middleware::map_response(async |mut answer: axum::response::Response| {
            answer.headers_mut().entry(header::CACHE_CONTROL).or_insert(HeaderValue::from_static("no-store"));
            answer
        }));
    Router::new().nest("/api", api).layer(TraceLayer::new_for_http()).with_state(app)
}

async fn ready(State(app): State<App>) -> error::Result<&'static str> {
    app.db.execute_unprepared("SELECT 1").await?;
    Ok("ready")
}
