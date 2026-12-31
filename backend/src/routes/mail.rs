//! Mail with customers. Nothing leaves this computer: in the sample, the customer's answer comes from the sample too.
use crate::auth::Me;
use crate::books::{self, Note, today};
use crate::check;
use crate::core::kinds::DoingKind;
use crate::entities::{contacts, messages, threads};
use crate::error::{self, Api, Body, Path, Query, Result};
use crate::live::{self, News, Tag};
use crate::robot;
use crate::routes::figures::Which;
use crate::routes::views::{self, Who};
use crate::state::App;
use axum::extract::State;
use axum::routing::get;
use axum::{Json, Router};
use chrono::{DateTime, NaiveDate, Utc};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new().route("/mail", get(list).post(start)).route("/mail/{id}", get(page).post(write).put(change))
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Thread {
    pub id: Uuid,
    pub subject: String,
    pub who: Who,
    pub deal_id: Option<Uuid>,
    pub deal: Option<String>,
    pub owner_id: Uuid,
    pub touched_at: DateTime<Utc>,
    pub unread: bool,
    pub starred: bool,
    pub archived: bool,
    pub sleeps_on: Option<NaiveDate>,
    /// The first words of the last mail.
    pub last: String,
    /// The last mail is from the customer.
    pub theirs: bool,
    /// They wrote at least one time.
    pub answered: bool,
    pub mails: i64,
}

/// The first words, with a mark when there are more.
fn beginning<'a>(words: impl Iterator<Item = &'a str>, most: usize) -> String {
    let words: Vec<&str> = words.take(most + 1).collect();
    if words.len() > most { format!("{}…", words[..most].join(" ")) } else { words.join(" ") }
}

/// Threads in one line each.
pub async fn rows(db: &impl ConnectionTrait, find: Select<threads::Entity>) -> Result<Vec<Thread>> {
    let found = find.all(db).await?;
    let ids = found.iter().map(|t| t.id);
    let mails = messages::Entity::find().filter(messages::Column::ThreadId.is_in(ids)).order_by_asc(messages::Column::At).all(db).await?;
    let mut by_thread: HashMap<Uuid, Vec<messages::Model>> = HashMap::new();
    for m in mails {
        by_thread.entry(m.thread_id).or_default().push(m);
    }
    let people = views::people(db, found.iter().map(|t| t.contact_id)).await?;
    let deals = views::deal_names(db, found.iter().filter_map(|t| t.deal_id)).await?;
    Ok(found
        .into_iter()
        .filter_map(|t| {
            let (mails, who) = (by_thread.get(&t.id)?, people.get(&t.contact_id)?.clone());
            let last = mails.last()?;
            Some(Thread {
                last: beginning(last.text.split_whitespace(), 24),
                theirs: last.person_id.is_none(),
                answered: mails.iter().any(|m| m.person_id.is_none()),
                mails: mails.len() as i64,
                deal: t.deal_id.and_then(|id| deals.get(&id).cloned()),
                who,
                id: t.id,
                subject: t.subject,
                deal_id: t.deal_id,
                owner_id: t.owner_id,
                touched_at: t.touched_at,
                unread: t.unread,
                starred: t.starred,
                archived: t.archived,
                sleeps_on: t.sleeps_on,
            })
        })
        .collect())
}

/// Everything, the newest first. The browser sorts it into inbox, sent, asleep and archive.
async fn list(State(app): State<App>, _: Me, Query(w): Query<Which>) -> Api<Vec<Thread>> {
    let find = threads::Entity::find()
        .apply_if(w.who, |find, who| find.filter(threads::Column::OwnerId.eq(who)))
        .order_by_desc(threads::Column::TouchedAt)
        .limit(200);
    Ok(Json(rows(&app.db, find).await?))
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct Mail {
    id: Uuid,
    at: DateTime<Utc>,
    /// None when the customer wrote it.
    person_id: Option<Uuid>,
    text: String,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct ThreadPage {
    thread: Thread,
    mails: Vec<Mail>,
    warmth: i64,
    may_change: bool,
}

async fn show(db: &impl ConnectionTrait, me: &Me, id: Uuid) -> Api<ThreadPage> {
    let thread = rows(db, threads::Entity::find_by_id(id)).await?.pop().ok_or_else(|| error::missing("mail"))?;
    let mails = messages::Entity::find().filter(messages::Column::ThreadId.eq(id)).order_by_asc(messages::Column::At).all(db).await?;
    Ok(Json(ThreadPage {
        warmth: books::warmth_of(&books::warmth(db, Some(vec![thread.who.id])).await?, thread.who.id).score,
        may_change: me.may_change(thread.owner_id),
        mails: mails.into_iter().map(|m| Mail { id: m.id, at: m.at, person_id: m.person_id, text: m.text }).collect(),
        thread,
    }))
}

async fn page(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<ThreadPage> {
    show(&app.db, &me, id).await
}

/// One line for the timeline.
pub fn short(subject: &str, text: &str) -> String {
    let words = beginning(text.split_whitespace().skip_while(|w| !w.ends_with(',')).skip(1), 18);
    if words.is_empty() { subject.into() } else { format!("{subject}: {words}") }
}

/// Puts a mail into a thread, from one of us or from the customer.
pub async fn put(tx: &impl ConnectionTrait, t: &threads::Model, by: Option<Uuid>, text: &str) -> Result<()> {
    let row = messages::ActiveModel {
        id: Set(Uuid::new_v4()),
        thread_id: Set(t.id),
        at: Set(Utc::now()),
        person_id: Set(by),
        text: Set(text.into()),
    };
    row.insert(tx).await?;
    let contact = books::contact(tx, t.contact_id).await?;
    let kind = if by.is_some() { DoingKind::Sent } else { DoingKind::Got };
    let words = short(&t.subject, text);
    let note = Note { kind, account: contact.account_id, contact: Some(contact.id), deal: t.deal_id, by, text: &words };
    books::write_down(tx, note).await
}

/// Opens an empty thread.
pub async fn open(
    tx: &impl ConnectionTrait,
    contact: &contacts::Model,
    owner: Uuid,
    deal: Option<Uuid>,
    subject: String,
    later: Option<String>,
) -> Result<threads::Model> {
    let row = threads::ActiveModel {
        id: Set(Uuid::new_v4()),
        subject: Set(subject),
        contact_id: Set(contact.id),
        deal_id: Set(deal),
        owner_id: Set(owner),
        touched_at: Set(Utc::now()),
        unread: Set(false),
        starred: Set(false),
        archived: Set(false),
        sleeps_on: Set(None),
        later: Set(later),
    };
    Ok(row.insert(tx).await?)
}

#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct NewThread {
    contact_id: Uuid,
    #[ts(optional)]
    deal_id: Option<Uuid>,
    subject: String,
    text: String,
}

async fn start(State(app): State<App>, me: Me, Body(b): Body<NewThread>) -> Api<ThreadPage> {
    let subject = check::text(&b.subject, "subject", "a subject", 120)?;
    let text = check::text(&b.text, "text", "your mail", 4_000)?;
    let tx = app.db.begin().await?;
    let contact = books::contact(&tx, b.contact_id).await.map_err(|_| error::field("contactId", "Pick who gets it."))?;
    me.must_own(contact.owner_id)?;
    if let Some(deal) = b.deal_id
        && !views::deal_names(&tx, [deal]).await?.contains_key(&deal)
    {
        return Err(error::missing("deal"));
    }
    let later = app.config.demo_password.is_some().then(|| robot::small_talk(contact.id, &me.name));
    let t = open(&tx, &contact, me.id, b.deal_id, subject, later).await?;
    put(&tx, &t, Some(me.id), &text).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Mail, Tag::Contact, Tag::Deal])).await?;
    tx.commit().await?;
    robot::answer_later(&app, t.id);
    show(&app.db, &me, t.id).await
}

async fn take(tx: &DatabaseTransaction, me: &Me, id: Uuid) -> Result<threads::Model> {
    let t = threads::Entity::find_by_id(id).lock_exclusive().one(tx).await?.ok_or_else(|| error::missing("mail"))?;
    me.must_own(t.owner_id)?;
    Ok(t)
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct NewMail {
    text: String,
}

async fn write(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<NewMail>) -> Api<ThreadPage> {
    let text = check::text(&b.text, "text", "your mail", 4_000)?;
    let tx = app.db.begin().await?;
    let t = take(&tx, &me, id).await?;
    put(&tx, &t, Some(me.id), &text).await?;
    let answers = t.later.is_some();
    let mut row = t.into_active_model();
    (row.touched_at, row.unread, row.archived, row.sleeps_on) = (Set(Utc::now()), Set(false), Set(false), Set(None));
    row.update(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Mail, Tag::Contact, Tag::Deal])).await?;
    tx.commit().await?;
    if answers {
        robot::answer_later(&app, id);
    }
    show(&app.db, &me, id).await
}

/// Only what is given is changed.
#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts", optional_fields)]
struct ChangeThread {
    unread: Option<bool>,
    starred: Option<bool>,
    archived: Option<bool>,
    /// Out of sight until this day. Today wakes it up.
    sleeps_on: Option<NaiveDate>,
}

async fn change(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<ChangeThread>) -> Api<ThreadPage> {
    let tx = app.db.begin().await?;
    let mut t = take(&tx, &me, id).await?.into_active_model();
    if let Some(unread) = b.unread {
        t.unread = Set(unread);
    }
    if let Some(starred) = b.starred {
        t.starred = Set(starred);
    }
    if let Some(archived) = b.archived {
        (t.archived, t.sleeps_on) = (Set(archived), Set(None));
    }
    if let Some(day) = b.sleeps_on {
        t.sleeps_on = Set(Some(day).filter(|&d| d > today()));
    }
    t.update(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Mail])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}
