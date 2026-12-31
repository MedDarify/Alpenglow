//! Quotes: versions, discounts a manager has to allow, and a page where the customer signs without an account.
use crate::auth::Me;
use crate::books::{self, today};
use crate::check;
use crate::core::catalogue::PRODUCTS;
use crate::core::kinds::{DoingKind, QuoteState, Role};
use crate::core::money::{self, eur, percent};
use crate::core::secrets;
use crate::entities::{deals, people, quote_lines, quotes};
use crate::error::{self, Api, Body, Path, Result};
use crate::live::{self, News, Tag, notify};
use crate::paper::{Block, Paper, fact, file_name, heads};
use crate::routes::deals::{at_least_proposal, take, title, win, write_down};
use crate::routes::views::{self, Deal};
use crate::state::App;
use axum::extract::{FromRequestParts, State};
use axum::http::{header, request::Parts};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use ts_rs::TS;
use uuid::Uuid;

/// A rep can give this much alone, in hundredths of a percent. More waits for a manager.
const ALONE: i32 = 1_000;
const MOST: i32 = 3_000;
const TERMS: &str = "Half when you sign, half when the stations run. Fitting takes one day per floor. Two years of warranty on every part.";

pub fn routes() -> Router<App> {
    Router::new()
        .route("/deals/{id}/quotes", post(add))
        .route("/quotes/{id}", get(page).put(change))
        .route("/quotes/{id}/send", post(send))
        .route("/quotes/{id}/back", post(send_back))
        .route("/quotes/{id}/countersign", post(countersign))
        .route("/quotes/{id}/pdf", get(pdf))
        .route("/sign/{token}", get(look).post(sign))
        .route("/sign/{token}/pdf", get(public_pdf))
}

#[derive(Clone, Debug, Serialize, Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Line {
    pub name: String,
    pub detail: String,
    pub qty: i32,
    /// The price of one.
    pub cents: i64,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Quote {
    pub id: Uuid,
    pub deal_id: Uuid,
    pub version: i32,
    pub state: QuoteState,
    pub lines: Vec<Line>,
    pub sum: i64,
    pub discount_bp: i32,
    pub discount: i64,
    pub total: i64,
    pub terms: String,
    pub valid_until: NaiveDate,
    pub note: String,
    /// The secret part of the link to sign. Only for people who may change the quote.
    pub token: Option<String>,
    pub made_at: DateTime<Utc>,
    pub approved_by: Option<Uuid>,
    pub sent_at: Option<DateTime<Utc>>,
    pub seen: i32,
    pub seen_at: Option<DateTime<Utc>>,
    pub signed_name: Option<String>,
    pub signed_at: Option<DateTime<Utc>>,
}

/// The version that counts. All others are replaced.
pub async fn latest(db: &impl ConnectionTrait, deal: Uuid) -> Result<Option<quotes::Model>> {
    Ok(quotes::Entity::find()
        .filter(quotes::Column::DealId.eq(deal))
        .filter(quotes::Column::State.ne(QuoteState::Old))
        .order_by_desc(quotes::Column::Version)
        .one(db)
        .await?)
}

async fn lines(db: &impl ConnectionTrait, quote: Uuid) -> Result<Vec<Line>> {
    let rows = quote_lines::Entity::find().filter(quote_lines::Column::QuoteId.eq(quote)).order_by_asc(quote_lines::Column::Place);
    Ok(rows.all(db).await?.into_iter().map(|l| Line { name: l.name, detail: l.detail, qty: l.qty, cents: l.unit_cents }).collect())
}

/// The sum, what goes off, and what is left to pay.
fn totals(lines: &[Line], discount_bp: i32) -> (i64, i64, i64) {
    let sum = money::sum(lines.iter().map(|l| (l.qty, l.cents)));
    let off = money::discount(sum, discount_bp);
    (sum, off, sum - off)
}

pub async fn quote(db: &impl ConnectionTrait, q: quotes::Model, may_change: bool) -> Result<Quote> {
    let lines = lines(db, q.id).await?;
    let (sum, discount, total) = totals(&lines, q.discount_bp);
    Ok(Quote {
        id: q.id,
        deal_id: q.deal_id,
        version: q.version,
        state: q.state,
        lines,
        sum,
        discount_bp: q.discount_bp,
        discount,
        total,
        terms: q.terms,
        valid_until: q.valid_until,
        note: q.note,
        token: may_change.then_some(q.token),
        made_at: q.made_at,
        approved_by: q.approved_by,
        sent_at: q.sent_at,
        seen: q.seen,
        seen_at: q.seen_at,
        signed_name: q.signed_name,
        signed_at: q.signed_at,
    })
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct Version {
    id: Uuid,
    version: i32,
    state: QuoteState,
    discount_bp: i32,
    total: i64,
    note: String,
    made_at: DateTime<Utc>,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct QuotePage {
    quote: Quote,
    deal: Deal,
    /// The newest first.
    versions: Vec<Version>,
    /// The person at the customer who signs, or the one we talk to.
    signer: String,
    may_change: bool,
}

async fn signer(db: &impl ConnectionTrait, d: &deals::Model) -> Result<String> {
    use crate::core::kinds::Part;
    use crate::entities::deal_people::{Column, Entity};
    let signs = Entity::find().filter(Column::DealId.eq(d.id)).filter(Column::Part.eq(Part::Signer)).one(db).await?;
    Ok(books::contact(db, signs.map_or(d.contact_id, |s| s.contact_id)).await?.name)
}

async fn find(db: &impl ConnectionTrait, id: Uuid) -> Result<quotes::Model> {
    quotes::Entity::find_by_id(id).one(db).await?.ok_or_else(|| error::missing("quote"))
}

async fn show(db: &impl ConnectionTrait, me: &Me, id: Uuid) -> Api<QuotePage> {
    let q = find(db, id).await?;
    let d = deals::Entity::find_by_id(q.deal_id).one(db).await?.ok_or_else(|| error::missing("deal"))?;
    let may_change = me.may_change(d.owner_id);
    let mut versions = Vec::new();
    let all = quotes::Entity::find().filter(quotes::Column::DealId.eq(d.id)).order_by_desc(quotes::Column::Version).all(db).await?;
    for v in all {
        let (_, _, total) = totals(&lines(db, v.id).await?, v.discount_bp);
        let (id, version, state) = (v.id, v.version, v.state);
        versions.push(Version { id, version, state, discount_bp: v.discount_bp, total, note: v.note, made_at: v.made_at });
    }
    Ok(Json(QuotePage {
        quote: quote(db, q, may_change).await?,
        signer: signer(db, &d).await?,
        deal: views::deals(db, vec![d]).await?.remove(0),
        versions,
        may_change,
    }))
}

async fn page(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<QuotePage> {
    show(&app.db, &me, id).await
}

pub async fn save_lines(tx: &impl ConnectionTrait, quote: Uuid, lines: &[Line]) -> Result<()> {
    quote_lines::Entity::delete_many().filter(quote_lines::Column::QuoteId.eq(quote)).exec(tx).await?;
    let rows = lines.iter().enumerate().map(|(place, l)| quote_lines::ActiveModel {
        id: Set(Uuid::new_v4()),
        quote_id: Set(quote),
        place: Set(place as i32),
        name: Set(l.name.trim().into()),
        detail: Set(l.detail.trim().into()),
        qty: Set(l.qty),
        unit_cents: Set(l.cents),
    });
    quote_lines::Entity::insert_many(rows).exec_without_returning(tx).await?;
    Ok(())
}

/// A first quote that fits the size of the customer: one floor station for every 120 people.
fn suggestion(people: i32) -> Vec<Line> {
    let stations = (people / 120).clamp(1, 40);
    let line = |n: usize, qty: i32| {
        let p = PRODUCTS[n];
        Line { name: p.name.into(), detail: p.detail.into(), qty, cents: p.cents }
    };
    vec![line(1, stations), line(5, stations), line(4, stations), line(6, 1)]
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct NewQuote {
    /// What is new in this version. May be empty for the first one.
    note: String,
}

/// The first quote of a deal, or the next version of it with the same lines.
async fn add(State(app): State<App>, me: Me, Path(deal): Path<Uuid>, Body(b): Body<NewQuote>) -> Api<QuotePage> {
    let note = check::maybe(&b.note, "note", 140)?;
    let tx = app.db.begin().await?;
    let d = take(&tx, &me, deal).await?;
    if !d.stage.open() {
        return Err(error::conflict("This deal is closed."));
    }
    let last = latest(&tx, deal).await?;
    let (version, content, discount, terms) = match &last {
        Some(q) if q.state == QuoteState::Signed => return Err(error::conflict("The customer has signed this version. Sign it too.")),
        Some(q) => (q.version + 1, lines(&tx, q.id).await?, q.discount_bp, q.terms.clone()),
        None => (1, suggestion(books::account(&tx, d.account_id).await?.size), 0, TERMS.to_string()),
    };
    if let Some(q) = last {
        let mut old = q.into_active_model();
        old.state = Set(QuoteState::Old);
        old.update(&tx).await?;
    }
    let id = Uuid::new_v4();
    let row = quotes::ActiveModel {
        id: Set(id),
        deal_id: Set(deal),
        version: Set(version),
        state: Set(QuoteState::Draft),
        discount_bp: Set(discount),
        terms: Set(terms),
        valid_until: Set(today() + Duration::days(30)),
        note: Set(if note.is_empty() && version == 1 { "First quote".into() } else { note }),
        token: Set(secrets::token().0),
        made_at: Set(Utc::now()),
        approved_by: Set(None),
        approved_at: Set(None),
        sent_at: Set(None),
        seen: Set(0),
        seen_at: Set(None),
        signed_name: Set(None),
        signed_at: Set(None),
    };
    row.insert(&tx).await?;
    save_lines(&tx, id, &content).await?;
    at_least_proposal(&tx, &d, totals(&content, discount).2, QuoteState::Draft).await?;
    write_down(&tx, Some(me.id), &d, DoingKind::Quote, &format!("Started version {version} of the quote")).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

fn check_lines(lines: &[Line]) -> Result<()> {
    if lines.is_empty() {
        return Err(error::field("lines", "Add at least one product or job."));
    }
    if lines.len() > 20 {
        return Err(error::field("lines", "Use up to 20 lines."));
    }
    for l in lines {
        check::text(&l.name, "lines", "a name for every line", 80)?;
        check::maybe(&l.detail, "lines", 140)?;
        if !(1..=10_000).contains(&l.qty) || !(0..=100_000_000).contains(&l.cents) {
            return Err(error::field("lines", format!("Check the number and the price of \"{}\".", l.name.trim())));
        }
    }
    Ok(())
}

#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct SaveQuote {
    lines: Vec<Line>,
    discount_bp: i32,
    terms: String,
    valid_until: NaiveDate,
}

/// Takes a quote and its deal for changing.
async fn take_quote(tx: &DatabaseTransaction, me: &Me, id: Uuid) -> Result<(quotes::Model, deals::Model)> {
    let deal = take(tx, me, find(tx, id).await?.deal_id).await?;
    Ok((find(tx, id).await?, deal)) // read again: it may have changed while we waited for the deal
}

async fn change(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<SaveQuote>) -> Api<QuotePage> {
    check_lines(&b.lines)?;
    if !(0..=MOST).contains(&b.discount_bp) {
        return Err(error::field("discountBp", format!("The most is {}.", percent(MOST.into()))));
    }
    if b.valid_until < today() {
        return Err(error::field("validUntil", "Pick today or a later day."));
    }
    let terms = check::text(&b.terms, "terms", "the terms", 600)?;
    let tx = app.db.begin().await?;
    let (q, d) = take_quote(&tx, &me, id).await?;
    if q.state != QuoteState::Draft {
        return Err(error::conflict("Only a draft can be changed. Make a new version."));
    }
    save_lines(&tx, id, &b.lines).await?;
    let mut q = q.into_active_model();
    (q.discount_bp, q.terms, q.valid_until) = (Set(b.discount_bp), Set(terms), Set(b.valid_until));
    q.update(&tx).await?;
    at_least_proposal(&tx, &d, totals(&b.lines, b.discount_bp).2, QuoteState::Draft).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

/// Sends a draft. A big discount waits for a manager first; when a manager sends it, it is allowed.
async fn send(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<QuotePage> {
    let tx = app.db.begin().await?;
    let (was, d) = take_quote(&tx, &me, id).await?;
    let allowed = was.discount_bp <= ALONE || me.manager();
    let link = format!("/quotes/{id}");
    match was.state {
        QuoteState::Draft => {}
        QuoteState::Waiting if me.manager() => {}
        QuoteState::Waiting => return Err(error::conflict("This quote waits for a manager.")),
        _ => return Err(error::conflict("This quote is out already.")),
    }
    let content = lines(&tx, id).await?;
    let total = totals(&content, was.discount_bp).2;
    let (version, off) = (was.version, percent(was.discount_bp.into()));
    let waited = was.state == QuoteState::Waiting;
    let mut q = was.into_active_model();
    if !allowed {
        q.state = Set(QuoteState::Waiting);
        q.update(&tx).await?;
        let managers = people::Entity::find().filter(people::Column::Role.eq(Role::Manager)).all(&tx).await?;
        let text = format!("{}: {off} off, {} in all", title(&tx, &d).await?, eur(total));
        notify(&tx, me.id, managers.into_iter().map(|m| m.id), "A discount waits for you", &text, &link).await?;
        write_down(&tx, Some(me.id), &d, DoingKind::Quote, &format!("Asked a manager for {off} off")).await?;
    } else {
        let now = Utc::now();
        (q.state, q.sent_at) = (Set(QuoteState::Sent), Set(Some(now)));
        if waited || q.discount_bp.clone().unwrap() > ALONE {
            (q.approved_by, q.approved_at) = (Set(Some(me.id)), Set(Some(now)));
        }
        q.update(&tx).await?;
        at_least_proposal(&tx, &d, total, QuoteState::Sent).await?;
        write_down(&tx, Some(me.id), &d, DoingKind::Quote, &format!("Sent version {version} of the quote, {}", eur(total))).await?;
        if waited {
            notify(&tx, me.id, [d.owner_id], "Your discount is allowed", &format!("{} is on its way", title(&tx, &d).await?), &link)
                .await?;
        }
    }
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

/// A manager says no to a discount, or the rep wants to change it first.
async fn send_back(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<QuotePage> {
    let tx = app.db.begin().await?;
    let (q, d) = take_quote(&tx, &me, id).await?;
    if q.state != QuoteState::Waiting {
        return Err(error::conflict("This quote is not waiting."));
    }
    let mut q = q.into_active_model();
    q.state = Set(QuoteState::Draft);
    q.update(&tx).await?;
    notify(
        &tx,
        me.id,
        [d.owner_id],
        "Your quote came back",
        &format!("{}: try a smaller discount", title(&tx, &d).await?),
        &format!("/quotes/{id}"),
    )
    .await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

/// We sign after the customer. Then the deal is won.
async fn countersign(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<QuotePage> {
    let tx = app.db.begin().await?;
    let (q, d) = take_quote(&tx, &me, id).await?;
    if q.state != QuoteState::Signed {
        return Err(error::conflict("The customer has to sign first."));
    }
    let total = totals(&lines(&tx, id).await?, q.discount_bp).2;
    let mut q = q.into_active_model();
    q.state = Set(QuoteState::Done);
    q.update(&tx).await?;
    if d.stage.open() {
        win(&tx, &me, &d, total).await?;
    }
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

/// What the customer sees. No token and no numbers of ours are in it.
#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct PublicQuote {
    quote: Quote,
    company: String,
    customer: String,
    city: String,
    signer: String,
    seller: String,
    title: String,
    email: String,
}

async fn by_token(db: &impl ConnectionTrait, token: &str) -> Result<(quotes::Model, deals::Model)> {
    let q = quotes::Entity::find().filter(quotes::Column::Token.eq(token)).one(db).await?;
    // A draft has a link already, but nobody outside may see it.
    let q = q.filter(|q| !matches!(q.state, QuoteState::Draft | QuoteState::Waiting)).ok_or_else(|| error::missing("quote"))?;
    let d = deals::Entity::find_by_id(q.deal_id).one(db).await?.ok_or_else(|| error::missing("quote"))?;
    Ok((q, d))
}

async fn public(db: &impl ConnectionTrait, q: quotes::Model, d: &deals::Model) -> Result<PublicQuote> {
    let seller = people::Entity::find_by_id(d.owner_id).one(db).await?.ok_or_else(|| error::missing("person"))?;
    let account = books::account(db, d.account_id).await?;
    Ok(PublicQuote {
        quote: quote(db, q, false).await?,
        company: books::company(db).await?.name,
        customer: account.name,
        city: account.city,
        signer: signer(db, d).await?,
        seller: seller.name,
        title: seller.title,
        email: seller.email,
    })
}

/// The customer opens the link. When one of us looks, it does not count.
async fn look(State(app): State<App>, Path(token): Path<String>, mut parts: Parts) -> Api<PublicQuote> {
    let ours = Me::from_request_parts(&mut parts, &app).await.is_ok();
    let tx = app.db.begin().await?;
    let (mut q, d) = by_token(&tx, &token).await?;
    if !ours && q.state == QuoteState::Sent {
        let mut seen = q.clone().into_active_model();
        (seen.seen, seen.seen_at) = (Set(q.seen + 1), Set(Some(Utc::now())));
        q = seen.update(&tx).await?;
        if q.seen == 1 {
            let who = signer(&tx, &d).await?;
            notify(
                &tx,
                Uuid::nil(),
                [d.owner_id],
                &format!("{who} opened the quote"),
                &title(&tx, &d).await?,
                &format!("/quotes/{}", q.id),
            )
            .await?;
        }
        live::tell(&tx, &News::changed(Uuid::nil(), &[Tag::Deal])).await?;
    }
    let page = public(&tx, q, &d).await?;
    tx.commit().await?;
    Ok(Json(page))
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Signature {
    name: String,
}

async fn sign(State(app): State<App>, Path(token): Path<String>, Body(b): Body<Signature>) -> Api<PublicQuote> {
    let name = check::text(&b.name, "name", "your full name", 80)?;
    if !name.contains(' ') {
        return Err(error::field("name", "Enter your first and last name."));
    }
    let tx = app.db.begin().await?;
    let (_, d) = by_token(&tx, &token).await?;
    let d = deals::Entity::find_by_id(d.id).lock_exclusive().one(&tx).await?.unwrap_or(d);
    let (q, _) = by_token(&tx, &token).await?;
    match q.state {
        QuoteState::Sent if q.valid_until < today() => return Err(error::conflict("This quote is no longer valid. Ask for a new one.")),
        QuoteState::Sent if d.stage.open() => {}
        QuoteState::Old => return Err(error::conflict("There is a newer version of this quote. Ask for the new link.")),
        QuoteState::Sent => return Err(error::conflict("This quote is closed.")),
        _ => return Err(error::conflict("This quote is signed already.")),
    }
    let mut signed = q.into_active_model();
    (signed.state, signed.signed_name, signed.signed_at) = (Set(QuoteState::Signed), Set(Some(name.clone())), Set(Some(Utc::now())));
    let q = signed.update(&tx).await?;
    write_down(&tx, None, &d, DoingKind::Quote, &format!("{name} signed the quote")).await?;
    let text = format!("{} is waiting for your name", title(&tx, &d).await?);
    notify(&tx, Uuid::nil(), [d.owner_id], &format!("{name} signed"), &text, &format!("/quotes/{}", q.id)).await?;
    live::tell(&tx, &News::changed(Uuid::nil(), &[Tag::Deal])).await?;
    let page = public(&tx, q, &d).await?;
    tx.commit().await?;
    Ok(Json(page))
}

async fn pdf(State(app): State<App>, _: Me, Path(id): Path<Uuid>) -> Result<Response> {
    let q = find(&app.db, id).await?;
    let d = deals::Entity::find_by_id(q.deal_id).one(&app.db).await?.ok_or_else(|| error::missing("deal"))?;
    Ok(answer(paper(public(&app.db, q, &d).await?, &d)))
}

async fn public_pdf(State(app): State<App>, Path(token): Path<String>) -> Result<Response> {
    let (q, d) = by_token(&app.db, &token).await?;
    Ok(answer(paper(public(&app.db, q, &d).await?, &d)))
}

fn answer(paper: Paper) -> Response {
    let name = format!("attachment; filename=\"{}.pdf\"", paper.file);
    ([(header::CONTENT_TYPE, "application/pdf".to_string()), (header::CONTENT_DISPOSITION, name)], paper.pdf()).into_response()
}

fn paper(p: PublicQuote, d: &deals::Model) -> Paper {
    let q = p.quote;
    let number = format!("{}-{}", d.number, q.version);
    let row = |l: &Line| vec![l.name.clone(), l.qty.to_string(), eur(l.cents), eur(i64::from(l.qty) * l.cents)];
    let last = |label: &str, cents: i64| vec![label.to_string(), String::new(), String::new(), eur(cents)];
    let mut sums = Vec::new();
    if q.discount > 0 {
        sums.push(last("Before the discount", q.sum));
        sums.push(last(&format!("{} off", percent(q.discount_bp.into())), -q.discount));
    }
    sums.push(last("To pay", q.total));
    Paper {
        file: file_name(&format!("quote {number} {}", p.customer)),
        company: p.company.clone(),
        title: format!("Quote for {}", p.customer),
        intro: format!("Made for {} by {}. Prices are without tax.", p.signer, p.seller),
        facts: vec![
            fact("Number", number),
            fact("Date", q.made_at.format("%-d %B %Y").to_string()),
            fact("Valid until", q.valid_until.format("%-d %B %Y").to_string()),
            fact("To pay", eur(q.total)),
        ],
        blocks: vec![
            Block::Table {
                title: "What you get".into(),
                heads: heads(&["Product", ">How many", ">Each", ">Together"]),
                rows: q.lines.iter().map(row).collect(),
                sums,
            },
            Block::Words { title: "Terms".into(), lines: vec![q.terms] },
            Block::Sign([
                (format!("For {}", p.customer), q.signed_name),
                (format!("For {}", p.company), (q.state == QuoteState::Done).then(|| p.seller.clone())),
            ]),
        ],
        foot: format!("{}, {}, {}", p.seller, p.title, p.email),
    }
}
