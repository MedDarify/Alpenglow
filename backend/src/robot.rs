//! What the server does by itself: the steps of sequences, mails that wake up, and the answers of the sample's customers.
use crate::books::{self, today};
use crate::core::kinds::{Flow, StepKind, Way};
use crate::core::outreach::{fill, working_day, works};
use crate::entities::{contacts, enrolments, follows, sendings, sequence_steps, sequences, tasks, threads};
use crate::error::Result;
use crate::live::{self, News, Tag, notify};
use crate::routes::mail;
use crate::state::App;
use chrono::{NaiveDate, Utc};
use sea_orm::*;
use std::collections::HashMap;
use std::time::Duration;
use uuid::Uuid;

/// Goes round once a minute for as long as the server runs.
pub async fn run(app: App) {
    let mut stopping = app.stopping.clone();
    loop {
        match round(&app.db, today()).await {
            Ok(0) => {}
            Ok(n) => tracing::info!(done = n, "did what was due"),
            Err(e) => tracing::warn!(error = %e.message, "could not do what was due"),
        }
        tokio::select! {
            _ = tokio::time::sleep(Duration::from_secs(60)) => {}
            _ = stopping.wait_for(|stop| *stop) => return,
        }
    }
}

/// Does what is due on this day and says how much it was. Only one copy of the server does it at a time.
pub async fn round(db: &DatabaseConnection, day: NaiveDate) -> Result<usize> {
    let tx = db.begin().await?;
    let row = Statement::from_string(DbBackend::Postgres, "SELECT pg_try_advisory_xact_lock(5301) AS mine");
    if !tx.query_one_raw(row).await?.is_some_and(|r| r.try_get("", "mine").unwrap_or(false)) {
        return Ok(0);
    }
    let done = wake(&tx, day).await? + if works(day) { steps(&tx, day).await? } else { 0 };
    tx.commit().await?;
    Ok(done)
}

/// Mails that were put to sleep until this day come back to the inbox.
async fn wake(tx: &DatabaseTransaction, day: NaiveDate) -> Result<usize> {
    let awake = threads::Entity::find().filter(threads::Column::SleepsOn.lte(day)).all(tx).await?;
    let n = awake.len();
    for t in awake {
        let link = format!("/inbox?mail={}", t.id);
        notify(tx, Uuid::nil(), [t.owner_id], "A mail is back in your inbox", &t.subject, &link).await?;
        let mut row = t.into_active_model();
        (row.sleeps_on, row.unread, row.touched_at) = (Set(None), Set(true), Set(Utc::now()));
        row.update(tx).await?;
    }
    if n > 0 {
        live::tell(tx, &News::changed(Uuid::nil(), &[Tag::Mail])).await?;
    }
    Ok(n)
}

/// The next step of everybody who runs in an active sequence, if its day has come. One step a day at most.
async fn steps(tx: &DatabaseTransaction, day: NaiveDate) -> Result<usize> {
    let active: Vec<Uuid> =
        sequences::Entity::find().filter(sequences::Column::State.eq(Flow::Active)).all(tx).await?.into_iter().map(|s| s.id).collect();
    let mut all: HashMap<Uuid, Vec<sequence_steps::Model>> = HashMap::new();
    for s in sequence_steps::Entity::find().order_by_asc(sequence_steps::Column::Place).all(tx).await? {
        all.entry(s.sequence_id).or_default().push(s);
    }
    let running = enrolments::Entity::find()
        .filter(enrolments::Column::State.eq(Way::Running))
        .filter(enrolments::Column::SequenceId.is_in(active))
        .order_by_asc(enrolments::Column::StartedOn)
        .limit(500)
        .all(tx)
        .await?;
    let mut n = 0;
    for e in running {
        let steps = all.get(&e.sequence_id).map_or(&[][..], |v| v);
        let had_one = e.done > 0 && e.changed_at.date_naive() >= day;
        match steps.get(e.done as usize) {
            Some(step) if !had_one && working_day(e.started_on, step.day) <= day => {
                let last = e.done as usize + 1 == steps.len();
                do_step(tx, day, step, &e).await?;
                let mut row = e.into_active_model();
                (row.done, row.changed_at) = (Set(step.place + 1), Set(Utc::now()));
                if last && step.kind != StepKind::Email {
                    row.state = Set(Way::Finished);
                }
                row.update(tx).await?;
                n += 1;
            }
            // After the last mail there is a week to answer.
            None if working_day(e.changed_at.date_naive(), 5) <= day => {
                let mut row = e.into_active_model();
                (row.state, row.changed_at) = (Set(Way::Finished), Set(Utc::now()));
                row.update(tx).await?;
                n += 1;
            }
            _ => {}
        }
    }
    if n > 0 {
        live::tell(tx, &News::changed(Uuid::nil(), &[Tag::Sequence, Tag::Mail, Tag::Task, Tag::Contact])).await?;
    }
    Ok(n)
}

async fn do_step(tx: &DatabaseTransaction, day: NaiveDate, step: &sequence_steps::Model, e: &enrolments::Model) -> Result<()> {
    let contact = books::contact(tx, e.contact_id).await?;
    let account = books::account(tx, contact.account_id).await?;
    let first = contact.name.split(' ').next().unwrap_or(&contact.name);
    // Half of the people get the second subject. The same person always gets the same one.
    let variant_b = step.title_b.is_some() && contact.id.as_u128() % 2 == 1;
    let title = step.title_b.as_ref().filter(|_| variant_b).unwrap_or(&step.title);
    let title = fill(title, first, &account.name);
    if step.kind == StepKind::Email {
        let t = mail::open(tx, &contact, contact.owner_id, None, title, None).await?;
        mail::put(tx, &t, Some(contact.owner_id), &fill(&step.text, first, &account.name)).await?;
    } else {
        let task = tasks::ActiveModel {
            id: Set(Uuid::new_v4()),
            text: Set(title),
            due_on: Set(day),
            owner_id: Set(contact.owner_id),
            contact_id: Set(Some(contact.id)),
            deal_id: Set(None),
            done_at: Set(None),
            made_at: Set(Utc::now()),
        };
        task.insert(tx).await?;
    }
    let sent = sendings::ActiveModel {
        id: Set(Uuid::new_v4()),
        step_id: Set(step.id),
        enrolment_id: Set(e.id),
        variant_b: Set(variant_b),
        at: Set(Utc::now()),
        opened_at: Set(None),
        answered_at: Set(None),
    };
    sent.insert(tx).await?;
    Ok(())
}

/// Somebody answered or agreed to meet, so no more steps go out to them.
pub async fn stop_sequences(tx: &impl ConnectionTrait, contact: Uuid, why: Way) -> Result<()> {
    let running = enrolments::Entity::find()
        .filter(enrolments::Column::ContactId.eq(contact))
        .filter(enrolments::Column::State.eq(Way::Running))
        .all(tx)
        .await?;
    for e in running {
        let last =
            sendings::Entity::find().filter(sendings::Column::EnrolmentId.eq(e.id)).order_by_desc(sendings::Column::At).one(tx).await?;
        let now = Utc::now();
        if let Some(s) = last {
            let mut row = s.clone().into_active_model();
            (row.opened_at, row.answered_at) = (Set(s.opened_at.or(Some(now))), Set(Some(now)));
            row.update(tx).await?;
        }
        let mut row = e.into_active_model();
        (row.state, row.changed_at) = (Set(why), Set(now));
        row.update(tx).await?;
        live::tell(tx, &News::changed(Uuid::nil(), &[Tag::Sequence])).await?;
    }
    Ok(())
}

/// What a sample customer says to a new mail.
pub fn small_talk(contact: Uuid, from: &str) -> String {
    let first = from.split(' ').next().unwrap_or(from);
    let say = [
        "thank you, this comes at a good moment. I show it to my colleagues on Thursday and write to you after that.",
        "good to hear from you. Can you tell me how long the fitting takes for one floor? We can only close it on a Monday.",
        "I am out this week, but the short answer is yes. Send me two times for a call and I pick one.",
        "we talked about it this morning. The price is fine, the pipes in our old wing are the question. Could somebody look at them?",
    ];
    format!("Hello {first},\n\n{}", say[(contact.as_u128() % say.len() as u128) as usize])
}

/// In the sample, the customer answers a few seconds after we wrote.
pub fn answer_later(app: &App, thread: Uuid) {
    let db = app.db.clone();
    tokio::spawn(async move {
        tokio::time::sleep(Duration::from_secs(7)).await;
        if let Err(e) = answer(&db, thread).await {
            tracing::warn!(error = %e.message, "the sample customer could not answer");
        }
    });
}

pub async fn answer(db: &DatabaseConnection, thread: Uuid) -> Result<()> {
    let tx = db.begin().await?;
    let Some(t) = threads::Entity::find_by_id(thread).lock_exclusive().one(&tx).await? else { return Ok(()) };
    let Some(text) = t.later.clone() else { return Ok(()) };
    mail::put(&tx, &t, None, &text).await?;
    stop_sequences(&tx, t.contact_id, Way::Answered).await?;
    let mut row = t.clone().into_active_model();
    (row.later, row.unread, row.archived, row.sleeps_on, row.touched_at) = (Set(None), Set(true), Set(false), Set(None), Set(Utc::now()));
    row.update(&tx).await?;
    let name = contacts::Entity::find_by_id(t.contact_id).one(&tx).await?.map_or("They".into(), |c| c.name);
    let fans = follows::Entity::find().filter(follows::Column::ContactId.eq(t.contact_id)).all(&tx).await?;
    let mut to: Vec<Uuid> = fans.into_iter().map(|f| f.person_id).chain([t.owner_id]).collect();
    to.sort_unstable();
    to.dedup();
    notify(&tx, Uuid::nil(), to, &format!("{name} answered"), &t.subject, &format!("/inbox?mail={}", t.id)).await?;
    live::tell(&tx, &News::changed(Uuid::nil(), &[Tag::Mail, Tag::Contact, Tag::Deal])).await?;
    tx.commit().await?;
    Ok(())
}
