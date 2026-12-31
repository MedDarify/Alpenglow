//! The sample company: Saltmere sells water stations. It is made around today, so there is always a quarter in full swing.
mod words;

use crate::books::{midnight, today};
use crate::core::catalogue::PRODUCTS;
use crate::core::kinds::{DoingKind, EventKind, Flow, Part, QuoteState, Role, Stage, StepKind, Trade, Way};
use crate::core::money::{discount, eur};
use crate::core::outreach::{working_day, works};
use crate::core::quarter::Quarter;
use crate::core::secrets;
use crate::entities::*;
use crate::routes::mail::short;
use chrono::{DateTime, Datelike, Duration, NaiveDate, Utc, Weekday};
use sea_orm::{ActiveModelBehavior, ActiveModelTrait, ConnectionTrait, DbErr, EntityTrait, IntoActiveModel, PaginatorTrait};
use std::collections::{HashMap, HashSet};
use uuid::Uuid;
use words::{ACCOUNTS, SEQUENCES, STORIES, Story, TOWNS, jobs, projects};

pub const DOMAIN: &str = "@saltmere.test";

/// Small and always the same, so two sample companies made on one day are equal.
struct Dice(u64);

impl Dice {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    /// A number from `low` to `high`, both included.
    fn from(&mut self, low: i64, high: i64) -> i64 {
        low + (self.next() % (high - low + 1) as u64) as i64
    }

    fn pick<T: Copy>(&mut self, list: &[T]) -> T {
        list[self.from(0, list.len() as i64 - 1) as usize]
    }

    fn one_in(&mut self, n: i64) -> bool {
        self.from(1, n) == 1
    }
}

/// The day that was `n` working days before today.
fn back(n: i32) -> NaiveDate {
    let mut day = today();
    while !works(day) {
        day -= Duration::days(1);
    }
    for _ in 0..n {
        day -= Duration::days(1);
        while !works(day) {
            day -= Duration::days(1);
        }
    }
    day
}

fn at(day: NaiveDate, hour: u32, minute: u32) -> DateTime<Utc> {
    midnight(day) + Duration::hours(hour.into()) + Duration::minutes(minute.into())
}

fn first(name: &str) -> &str {
    name.split(' ').next().unwrap_or(name)
}

/// How a customer is with us. The warmth itself is counted later from what happened.
#[derive(Clone, Copy, PartialEq)]
enum Mood {
    Warm,
    Mild,
    Cold,
}

struct Made {
    dice: Dice,
    now: DateTime<Utc>,
    accounts: Vec<accounts::Model>,
    contacts: Vec<contacts::Model>,
    moods: HashMap<Uuid, Mood>,
    deals: Vec<deals::Model>,
    parts: Vec<deal_people::Model>,
    quotes: Vec<quotes::Model>,
    lines: Vec<quote_lines::Model>,
    doings: Vec<doings::Model>,
}

/// What a new deal starts from.
struct Plan {
    contact: usize,
    name: String,
    stage: Stage,
    reached: i32,
    stations: i32,
    discount_bp: i32,
    made: DateTime<Utc>,
    closes: NaiveDate,
    closed: Option<DateTime<Utc>>,
}

impl Made {
    /// Something that happened, unless it would be in the future.
    fn happened(&mut self, at: DateTime<Utc>, kind: DoingKind, contact: &contacts::Model, deal: Option<Uuid>, ours: bool, text: String) {
        if at < self.now {
            self.doings.push(doings::Model {
                id: Uuid::new_v4(),
                at,
                kind,
                account_id: contact.account_id,
                contact_id: Some(contact.id),
                deal_id: deal,
                person_id: ours.then_some(contact.owner_id),
                text,
            });
        }
    }

    fn hour(&mut self) -> (u32, u32) {
        (self.dice.from(8, 16) as u32, self.dice.from(0, 11) as u32 * 5)
    }

    /// Four months of mails and talks. The mood says how often, how fast and until when.
    fn history(&mut self, contact: &contacts::Model, mood: Mood, told: bool) {
        let (mut day, last, step) = match mood {
            Mood::Warm => (self.dice.from(70, 95), self.dice.from(1, 4), (6, 10)),
            Mood::Mild => (self.dice.from(70, 95), self.dice.from(9, 18), (12, 19)),
            Mood::Cold => (self.dice.from(80, 110), self.dice.from(34, 60), (11, 18)),
        };
        // A story has its own last weeks.
        let last = if told { last.max(16) } else { last };
        while day > last {
            let (hour, minute) = self.hour();
            let talk = self.dice.one_in(if mood == Mood::Warm { 3 } else { 5 });
            if talk {
                let (kind, words) =
                    if self.dice.one_in(3) { (DoingKind::Meeting, words::MEETINGS) } else { (DoingKind::Call, words::CALLS) };
                let text = self.dice.pick(words).to_string();
                self.happened(at(back(day as i32), hour, minute), kind, contact, None, true, text);
            } else {
                let sent = at(back(day as i32), hour, minute);
                let text = self.dice.pick(words::SENT).to_string();
                self.happened(sent, DoingKind::Sent, contact, None, true, text);
                let hours = match mood {
                    Mood::Warm => self.dice.from(1, 22),
                    Mood::Mild => self.dice.from(26, 90),
                    Mood::Cold => self.dice.from(70, 200),
                };
                if mood != Mood::Cold || self.dice.one_in(2) {
                    let text = self.dice.pick(words::GOT).to_string();
                    self.happened(sent + Duration::hours(hours), DoingKind::Got, contact, None, false, text);
                }
            }
            if self.dice.one_in(6) {
                let text = self.dice.pick(words::NOTES).to_string();
                self.happened(at(back(day as i32), 16, 40), DoingKind::Note, contact, None, true, text);
            }
            day -= self.dice.from(step.0, step.1);
        }
        if told {
            return;
        }
        let (hour, minute) = self.hour();
        match mood {
            Mood::Cold => {
                // We wrote again, and nothing came back.
                for day in [last * 2 / 3, last / 3] {
                    self.happened(
                        at(back(day as i32), hour, minute),
                        DoingKind::Sent,
                        contact,
                        None,
                        true,
                        "Is the project still on?".into(),
                    );
                }
            }
            _ => {
                let text = self.dice.pick(words::GOT).to_string();
                self.happened(at(back(last as i32), hour, minute), DoingKind::Got, contact, None, false, text);
            }
        }
    }

    /// What a quote for this many stations says.
    fn content(trade: Trade, stations: i32) -> Vec<(usize, i32)> {
        let towers = if trade == Trade::Brewery { (stations + 1) / 2 } else { stations / 5 };
        let rest = stations - towers;
        let main = if matches!(trade, Trade::School | Trade::Clinic) { 0 } else { 1 };
        [(main, rest), (2, towers), (5, stations), (4, stations), (6, 1)].into_iter().filter(|&(_, qty)| qty > 0).collect()
    }

    fn deal(&mut self, p: Plan) -> usize {
        let contact = self.contacts[p.contact].clone();
        let trade = self.accounts.iter().find(|a| a.id == contact.account_id).map_or(Trade::Office, |a| a.trade);
        let content = Self::content(trade, p.stations);
        let sum: i64 = content.iter().map(|&(n, qty)| PRODUCTS[n].cents * i64::from(qty)).sum();
        let source = self.dice.pick(words::SOURCES);
        let id = Uuid::new_v4();
        let quoted = p.reached >= 2;
        let cents = if quoted { sum - discount(sum, p.discount_bp) } else { (sum + 50_000) / 100_000 * 100_000 };
        let lost = p.stage == Stage::Lost;
        let why = self.dice.pick(words::LOST);
        self.deals.push(deals::Model {
            id,
            number: 0,
            name: p.name,
            account_id: contact.account_id,
            contact_id: contact.id,
            owner_id: contact.owner_id,
            source,
            stage: p.stage,
            reached: p.reached,
            cents,
            closes_on: p.closes,
            closed_at: p.closed,
            lost_why: lost.then(|| why.to_string()),
            made_at: p.made,
            touched_at: p.closed.unwrap_or(p.made),
        });
        // The way through the stages, at even steps.
        let end = p.closed.unwrap_or(self.now);
        let steps = i64::from(p.reached.min(3));
        self.happened(
            p.made,
            DoingKind::Move,
            &contact,
            Some(id),
            true,
            format!("Opened the deal at about {}", eur((sum + 50_000) / 100_000 * 100_000)),
        );
        for n in 1..=steps {
            let when = p.made + (end - p.made) * n as i32 / (steps + 1) as i32;
            let (from, to) = (Stage::OPEN[n as usize - 1], Stage::OPEN[n as usize]);
            self.happened(when, DoingKind::Move, &contact, Some(id), true, format!("{} to {}", from.label(), to.label().to_lowercase()));
        }
        match p.stage {
            Stage::Won => self.happened(end, DoingKind::Won, &contact, Some(id), true, format!("Won at {}", eur(cents))),
            Stage::Lost => self.happened(end, DoingKind::Lost, &contact, Some(id), true, format!("Lost: {why}")),
            _ => {}
        }
        // Who decides. Often the boss signs, and the person we talk to wants it.
        let other = self.contacts.iter().find(|c| c.account_id == contact.account_id && c.id != contact.id).map(|c| c.id);
        let mine = if other.is_some() { Part::Champion } else { Part::Signer };
        self.parts.push(deal_people::Model { deal_id: id, contact_id: contact.id, part: mine });
        if let Some(contact_id) = other {
            self.parts.push(deal_people::Model { deal_id: id, contact_id, part: Part::Signer });
        }
        if quoted {
            let when = p.made + (end - p.made) * 2 / (steps + 1) as i32;
            let state = if p.stage == Stage::Won { QuoteState::Done } else { QuoteState::Sent };
            self.quote(id, &contact, &content, 1, state, p.discount_bp, when, p.closed);
        }
        self.deals.len() - 1
    }

    #[allow(clippy::too_many_arguments)]
    fn quote(
        &mut self,
        deal: Uuid,
        contact: &contacts::Model,
        content: &[(usize, i32)],
        version: i32,
        state: QuoteState,
        discount_bp: i32,
        made: DateTime<Utc>,
        signed: Option<DateTime<Utc>>,
    ) -> usize {
        let id = Uuid::new_v4();
        let out = !matches!(state, QuoteState::Draft | QuoteState::Waiting);
        let sent = made + Duration::hours(3);
        let signed_at = signed.filter(|_| matches!(state, QuoteState::Signed | QuoteState::Done));
        let seen = if out { self.dice.from(1, 6) as i32 } else { 0 };
        let signer = self.parts.iter().find(|p| p.deal_id == deal && p.part == Part::Signer).map_or(contact.id, |p| p.contact_id);
        let signer = self.contacts.iter().find(|c| c.id == signer).map_or(contact.name.clone(), |c| c.name.clone());
        self.quotes.push(quotes::Model {
            id,
            deal_id: deal,
            version,
            state,
            discount_bp,
            terms: "Half when you sign, half when the stations run. Fitting takes one day per floor. Two years of warranty on every part."
                .into(),
            valid_until: (made + Duration::days(45)).date_naive(),
            note: "First quote".into(),
            token: secrets::token().0,
            made_at: made,
            approved_by: None,
            approved_at: None,
            sent_at: out.then_some(sent),
            seen,
            seen_at: (seen > 0).then(|| (sent + Duration::hours(20)).min(self.now)),
            signed_name: signed_at.map(|_| signer),
            signed_at,
        });
        for (place, &(n, qty)) in content.iter().enumerate() {
            let p = PRODUCTS[n];
            self.lines.push(quote_lines::Model {
                id: Uuid::new_v4(),
                quote_id: id,
                place: place as i32,
                name: p.name.into(),
                detail: p.detail.into(),
                qty,
                unit_cents: p.cents,
            });
        }
        if out {
            self.happened(sent, DoingKind::Quote, contact, Some(deal), true, format!("Sent version {version} of the quote"));
        }
        self.quotes.len() - 1
    }
}

pub async fn is_empty(db: &impl ConnectionTrait) -> Result<bool, DbErr> {
    Ok(company::Entity::find().count(db).await? == 0)
}

/// Throws the whole company away. People have to sign in again.
pub async fn clear(db: &impl ConnectionTrait) -> Result<(), DbErr> {
    db.execute_unprepared("TRUNCATE company, people, accounts, sequences, notices CASCADE").await?;
    Ok(())
}

/// Saves many rows, a part at a time: one question to the database can only carry so many values.
async fn save<M, E, A>(db: &impl ConnectionTrait, rows: Vec<M>) -> Result<(), DbErr>
where
    M: IntoActiveModel<A> + sea_orm::ModelTrait<Entity = E>,
    A: ActiveModelTrait<Entity = E> + ActiveModelBehavior + Send,
    E: EntityTrait<Model = M, ActiveModel = A>,
{
    let mut rows = rows.into_iter().map(IntoActiveModel::into_active_model).peekable();
    while rows.peek().is_some() {
        E::insert_many(rows.by_ref().take(2_000).collect::<Vec<A>>()).exec_without_returning(db).await?;
    }
    Ok(())
}

/// Name, title, what they sell in a quarter, how they did in the last four (percent, the newest first), where they are now,
/// what they promise, and what they say to it.
type Seller = (&'static str, &'static str, i64, [i64; 4], i64, i64, &'static str);
const SELLERS: [Seller; 5] = [
    (
        "Idris Okonjo",
        "Hotels and energy",
        13_000_000,
        [112, 96, 104, 88],
        74,
        13_800_000,
        "Northline is signed. Casa Verde decides on Thursday.",
    ),
    ("Clara Voss", "Schools and offices", 12_000_000, [94, 108, 91, 97], 61, 12_200_000, "Everything depends on Linden School."),
    ("Mateo Ferrer", "Breweries and clinics", 11_500_000, [101, 87, 99, 92], 66, 11_000_000, ""),
    ("Yuki Tanabe", "Clinics and offices", 11_500_000, [86, 103, 78, 95], 48, 9_600_000, "Mistral may slip into the next quarter."),
    ("Owen Pryce", "Hotels and breweries", 11_000_000, [79, 84, 0, 0], 52, 9_800_000, "Two new taprooms are close."),
];

pub async fn fill(db: &impl ConnectionTrait, password: &str) -> Result<(), DbErr> {
    let (now, today) = (Utc::now(), today());
    // The business year starts in two months. So today is in the middle month of the last quarter.
    let year_starts = (today.month() + 1) % 12 + 1;
    let quarter = Quarter::of(today, year_starts);
    company::Model { id: 1, name: "Saltmere".into(), year_starts: year_starts as i32, made_at: now }.into_active_model().insert(db).await?;

    let plain = password.to_string();
    let hash = tokio::task::spawn_blocking(move || secrets::hash_password(&plain)).await.expect("hashing does not panic");
    let person = |n: i64, name: &str, title: &str, role, quota_cents| people::Model {
        id: Uuid::new_v4(),
        name: name.into(),
        email: format!("{}{DOMAIN}", first(name).to_lowercase()),
        password_hash: hash.clone(),
        role,
        title: title.into(),
        quota_cents,
        joined_on: today - Duration::days(1_500 - n * 190),
    };
    let manager = person(0, "Maya Lindqvist", "Head of sales", Role::Manager, 0);
    let sellers: Vec<people::Model> = (1..).zip(&SELLERS).map(|(n, s)| person(n, s.0, s.1, Role::Rep, s.2)).collect();
    let (boss, reps) = (manager.id, sellers.iter().map(|p| p.id).collect::<Vec<_>>());
    save(db, [vec![manager], sellers].concat()).await?;

    let mut m = Made {
        dice: Dice(5_300),
        now,
        accounts: vec![],
        contacts: vec![],
        moods: HashMap::new(),
        deals: vec![],
        parts: vec![],
        quotes: vec![],
        lines: vec![],
        doings: vec![],
    };
    customers(&mut m, &reps);
    old_deals(&mut m, quarter, year_starts, &reps);
    open_deals(&mut m, quarter, &reps);
    let (threads, messages) = stories(&mut m, &reps, boss);
    let events = calendar(&mut m, &reps, boss);

    // The numbers follow the days on which the deals were opened.
    m.deals.sort_by_key(|d| d.made_at);
    let last: HashMap<Uuid, DateTime<Utc>> = {
        let mut last = HashMap::new();
        for d in &m.doings {
            if let Some(deal) = d.deal_id {
                let latest = last.entry(deal).or_insert(d.at);
                *latest = (*latest).max(d.at);
            }
        }
        last
    };
    for (n, d) in m.deals.iter_mut().enumerate() {
        d.number = 1001 + n as i32;
        d.touched_at = last.get(&d.id).copied().unwrap_or(d.made_at);
    }
    let next = 1001 + m.deals.len();
    let bell = notices(&m, &reps, boss);
    let tasks = tasks(&mut m, &reps);
    let fans: Vec<follows::Model> =
        m.contacts.iter().take(6).step_by(2).map(|c| follows::Model { person_id: boss, contact_id: c.id }).collect();
    let promised: Vec<promises::Model> = reps
        .iter()
        .zip(&SELLERS)
        .map(|(&person_id, s)| promises::Model {
            person_id,
            starts_on: quarter.starts,
            cents: s.5,
            note: s.6.into(),
            at: at(back(3), 8, 30),
        })
        .collect();

    save(db, m.accounts.clone()).await?;
    save(db, m.contacts.clone()).await?;
    save(db, fans).await?;
    save(db, m.deals.clone()).await?;
    save(db, std::mem::take(&mut m.parts)).await?;
    save(db, std::mem::take(&mut m.quotes)).await?;
    save(db, std::mem::take(&mut m.lines)).await?;
    save(db, std::mem::take(&mut m.doings)).await?;
    save(db, threads).await?;
    save(db, messages).await?;
    save(db, events).await?;
    save(db, tasks).await?;
    outreach(db, &mut m, &reps).await?;
    save(db, promised).await?;
    save(db, bell).await?;
    db.execute_unprepared(&format!("SELECT setval('deal_numbers', {next}, false)")).await?;
    Ok(())
}

/// The companies, one or two people in each, and what was said with them.
fn customers(m: &mut Made, reps: &[Uuid]) {
    let mut emails = HashSet::new();
    let mut names = HashSet::new();
    for (n, &(name, trade, city, size)) in ACCOUNTS.iter().enumerate() {
        let story = STORIES.iter().find(|s| s.account == name);
        let town = TOWNS.iter().find(|t| t.name == city).expect("every city is in the list");
        let owner = reps[story.map_or(n % reps.len(), |s| s.owner)];
        let made_at = at(back(m.dice.from(260, 700) as i32), 10, 0);
        let id = Uuid::new_v4();
        m.accounts.push(accounts::Model {
            id,
            name: name.into(),
            trade,
            city: city.into(),
            country: town.country.into(),
            size,
            owner_id: owner,
            made_at,
        });
        let two = story.is_some() || !m.dice.one_in(3);
        for place in 0..if two { 2 } else { 1 } {
            let told = story.filter(|_| place == 0);
            let mut full = told.map(|s| s.name.to_string()).unwrap_or_default();
            while full.is_empty() || (told.is_none() && names.contains(&full)) {
                full = format!("{} {}", m.dice.pick(town.first), m.dice.pick(town.last));
            }
            names.insert(full.clone());
            let job = told.map_or_else(|| jobs(trade)[(n + place * 2) % 3], |s| s.job);
            let job = if place == 1 && story.is_some_and(|s| s.job == job) { jobs(trade)[(n + 1) % 3] } else { job };
            let plain = |t: &str| -> String {
                let soft = |c: char| match c {
                    'á' | 'ã' | 'â' | 'ä' | 'à' => 'a',
                    'é' | 'è' | 'ê' => 'e',
                    'í' => 'i',
                    'ó' | 'ö' | 'ô' | 'ø' => 'o',
                    'ú' | 'ü' => 'u',
                    'ç' => 'c',
                    c => c,
                };
                t.to_lowercase().chars().map(soft).filter(char::is_ascii_alphanumeric).collect()
            };
            let mut email = format!("{}@{}.test", plain(first(&full)), plain(name));
            if !emails.insert(email.clone()) {
                email = format!("{}@{}.test", plain(&full), plain(name));
                emails.insert(email.clone());
            }
            let mut tags = vec![m.dice.pick(words::TAGS)];
            if m.dice.one_in(2) {
                tags.push(m.dice.pick(words::TAGS));
            }
            tags.dedup();
            let contact = contacts::Model {
                id: Uuid::new_v4(),
                account_id: id,
                name: full,
                email,
                phone: format!("{} {} {}", town.phone, m.dice.from(100, 999), m.dice.from(100, 999)),
                job: job.into(),
                zone: town.zone.into(),
                tags: serde_json::json!(tags),
                owner_id: owner,
                made_at,
            };
            let mood = match (told, m.dice.from(1, 10)) {
                (Some(s), _) if matches!(s.account, "The Tidewater" | "Kessler Architects" | "Mistral Logistics") => Mood::Cold,
                (Some(_), _) | (None, 1..=4) => Mood::Warm,
                (None, 5..=7) => Mood::Mild,
                _ => Mood::Cold,
            };
            m.history(&contact, mood, told.is_some());
            m.moods.insert(contact.id, mood);
            m.contacts.push(contact);
        }
    }
}

fn contacts_of(m: &Made, rep: Uuid) -> Vec<usize> {
    (0..m.contacts.len()).filter(|&n| m.contacts[n].owner_id == rep).collect()
}

fn trade_of(m: &Made, contact: usize) -> Trade {
    m.accounts.iter().find(|a| a.id == m.contacts[contact].account_id).map_or(Trade::Office, |a| a.trade)
}

fn working(day: NaiveDate) -> NaiveDate {
    match day.weekday() {
        Weekday::Sat => day - Duration::days(1),
        Weekday::Sun => day - Duration::days(2),
        _ => day,
    }
}

/// Five quarters of deals that were won and lost.
fn old_deals(m: &mut Made, quarter: Quarter, year_starts: u32, reps: &[Uuid]) {
    let gone = (today() - quarter.starts).num_days();
    for (&rep, (_, _, quota, past, reached, ..)) in reps.iter().zip(&SELLERS) {
        // This quarter until yesterday, and then the four that are over.
        let mut q = quarter;
        let mut terms = vec![(q, *reached, gone - 1)];
        for &reached in past {
            q = q.before(year_starts);
            terms.push((q, reached, (q.after() - q.starts).num_days() - 1));
        }
        let mine = contacts_of(m, rep);
        for (q, reached, last_day) in terms {
            let target = quota * reached / 100;
            let mut won = 0;
            while target > 0 && last_day > 2 && won < target - 700_000 {
                // The last one fills the gap, so everybody lands near their number.
                let most = ((target - won) / 390_000).clamp(1, 16);
                let stations = m.dice.from(most.min(3), most) as i32;
                won += closed(m, &mine, q.starts, last_day, Stage::Won, stations);
                for _ in 0..if m.dice.one_in(2) { 1 } else { 2 } {
                    let stations = m.dice.from(1, 12) as i32;
                    closed(m, &mine, q.starts, last_day, Stage::Lost, stations);
                }
            }
        }
    }
}

fn closed(m: &mut Made, mine: &[usize], from: NaiveDate, last_day: i64, stage: Stage, stations: i32) -> i64 {
    let contact = m.dice.pick(mine);
    let day = working(from + Duration::days(m.dice.from(0, last_day))).max(from);
    let (hour, minute) = m.hour();
    let end = at(day, hour, minute);
    let way = if stage == Stage::Won { m.dice.from(24, 74) } else { m.dice.from(12, 90) };
    let reached = if stage == Stage::Won { 4 } else { m.dice.pick(&[0, 0, 0, 1, 1, 1, 2, 2, 3]) };
    let name = m.dice.pick(projects(trade_of(m, contact))).to_string();
    let discount_bp = m.dice.pick(&[0, 0, 0, 500, 800, 1_000]);
    let made = at(working(day - Duration::days(way)), 9, 30);
    let n = m.deal(Plan { contact, name, stage, reached, stations, discount_bp, made, closes: day, closed: Some(end) });
    m.deals[n].cents
}

/// The pipeline of today. The deals of the stories come later.
fn open_deals(m: &mut Made, quarter: Quarter, reps: &[Uuid]) {
    const EACH: [Stage; 4] = [Stage::Lead, Stage::Qualified, Stage::Proposal, Stage::Terms];
    let left = (quarter.ends() - today()).num_days().max(4);
    let told: HashSet<Uuid> = m.accounts.iter().filter(|a| STORIES.iter().any(|s| s.account == a.name)).map(|a| a.id).collect();
    let mut used = HashSet::new();
    for (n, &rep) in reps.iter().enumerate() {
        let mine: Vec<usize> = contacts_of(m, rep).into_iter().filter(|&c| !told.contains(&m.contacts[c].account_id)).collect();
        for (k, stage) in EACH.into_iter().enumerate() {
            // One deal for a company at a time.
            let free: Vec<usize> = mine.iter().copied().filter(|&c| !used.contains(&m.contacts[c].account_id)).collect();
            if free.is_empty() || (n + k) % 5 == 4 {
                continue;
            }
            let contact = m.dice.pick(&free);
            used.insert(m.contacts[contact].account_id);
            let age = [m.dice.from(2, 14), m.dice.from(12, 30), m.dice.from(25, 50), m.dice.from(35, 70)][k];
            let closes = match k {
                0 => today() + Duration::days(m.dice.from(left + 5, left + 60)),
                1 => today() + Duration::days(m.dice.from(left / 2, left + 30)),
                2 => today() + Duration::days(m.dice.from(6, left + 6)),
                _ => today() + Duration::days(m.dice.from(2, left)),
            };
            let name = m.dice.pick(projects(trade_of(m, contact))).to_string();
            let stations = m.dice.from(3, 14) as i32;
            let discount_bp = m.dice.pick(&[0, 0, 500, 800]);
            let made = at(working(today() - Duration::days(age)), 9, 30);
            let closes = working_day(closes, 0);
            m.deal(Plan { contact, name, stage, reached: stage.step(), stations, discount_bp, made, closes, closed: None });
        }
    }
}

/// The conversations that were written by hand, with their deals.
fn stories(m: &mut Made, reps: &[Uuid], boss: Uuid) -> (Vec<threads::Model>, Vec<messages::Model>) {
    let (mut threads, mut mails) = (vec![], vec![]);
    for s in STORIES {
        let contact = m.contacts.iter().position(|c| c.name == s.name).expect("every story has its person");
        let who = m.contacts[contact].clone();
        let deal = story_deal(m, s, contact, boss);
        let id = Uuid::new_v4();
        for &(ago, hour, ours, text) in s.mails {
            let when = at(back(ago), hour, 12);
            let kind = if ours { DoingKind::Sent } else { DoingKind::Got };
            m.happened(when, kind, &who, Some(deal), ours, short(s.subject, text));
            mails.push(messages::Model {
                id: Uuid::new_v4(),
                thread_id: id,
                at: when,
                person_id: ours.then_some(reps[s.owner]),
                text: text.into(),
            });
        }
        let &(ago, hour, ours, _) = s.mails.last().expect("every story has a mail");
        threads.push(threads::Model {
            id,
            subject: s.subject.into(),
            contact_id: who.id,
            deal_id: Some(deal),
            owner_id: reps[s.owner],
            touched_at: at(back(ago), hour, 12),
            unread: !ours && ago <= 3,
            starred: matches!(s.account, "Casa Verde" | "Northline Energy" | "Zorghuis De Linde"),
            archived: false,
            sleeps_on: None,
            later: s.later.map(Into::into),
        });
    }
    (threads, mails)
}

fn story_deal(m: &mut Made, s: &Story, contact: usize, boss: Uuid) -> Uuid {
    let oldest = s.mails[0].0;
    let made = at(back(oldest + 14), 11, 0);
    let closed = (s.stage == Stage::Won).then(|| at(back(13), 15, 0));
    let ahead = |days: i64| working_day(today() + Duration::days(days), 0);
    let closes = match (s.account, s.stage) {
        ("Mistral Logistics", _) => back(4), // it is late
        (_, Stage::Won) => back(13),
        (_, Stage::Lead) => ahead(55),
        (_, Stage::Qualified) => ahead(34),
        (_, Stage::Proposal) => ahead(16),
        _ => ahead(8),
    };
    // Schools ask for more than a rep may give.
    let discount_bp = match s.account {
        "Linden School" => 1_500,
        "Northline Energy" | "Casa Verde" => 800,
        _ => 0,
    };
    let name = s.project.to_string();
    let plan = Plan { contact, name, stage: s.stage, reached: s.stage.step(), stations: s.stations, discount_bp, made, closes, closed };
    let n = m.deal(plan);
    let (deal, who) = (m.deals[n].id, m.contacts[contact].clone());
    let q = m.quotes.iter().position(|q| q.deal_id == deal);
    let Some(q) = q else {
        if s.account == "Brouwerij Kraan" {
            m.parts.retain(|p| p.deal_id != deal || p.part != Part::Signer); // nobody asked yet who signs
        }
        return deal;
    };
    let content = Made::content(trade_of(m, contact), s.stations);
    let more: Vec<(usize, i32)> = content.iter().map(|&(p, qty)| (p, if qty > 1 { qty + 3 } else { qty })).collect();
    match s.account {
        // The first version was bigger, the second is signed and waits for us.
        "Northline Energy" => {
            m.quotes[q].note = "Without the canteen, with a filter plan for all floors".into();
            (m.quotes[q].version, m.quotes[q].seen) = (2, 3);
            (m.quotes[q].made_at, m.quotes[q].sent_at) = (at(back(6), 7, 40), Some(at(back(6), 8, 5)));
            let signer = m.parts.iter().find(|p| p.deal_id == deal && p.part == Part::Signer).map(|p| p.contact_id);
            let signer = m.contacts.iter().find(|c| Some(c.id) == signer).map_or(who.name.clone(), |c| c.name.clone());
            (m.quotes[q].state, m.quotes[q].signed_at) = (QuoteState::Signed, Some(at(back(2), 13, 2)));
            m.quotes[q].signed_name = Some(signer.clone());
            m.quotes[q].valid_until = ahead(24);
            m.happened(at(back(2), 13, 2), DoingKind::Quote, &who, Some(deal), false, format!("{signer} signed the quote"));
            m.quote(deal, &who, &more, 1, QuoteState::Old, 0, at(back(15), 10, 0), None);
        }
        "Casa Verde" => {
            m.quotes[q].note = "Drain through the laundry shaft, fitting after the holidays".into();
            (m.quotes[q].version, m.quotes[q].state) = (3, QuoteState::Draft);
            m.quotes[q].made_at = at(back(1), 11, 30);
            (m.quotes[q].sent_at, m.quotes[q].seen, m.quotes[q].seen_at) = (None, 0, None);
            m.quotes[q].valid_until = ahead(30);
            m.doings.retain(|d| d.deal_id != Some(deal) || d.kind != DoingKind::Quote);
            let old = m.quote(deal, &who, &more, 1, QuoteState::Old, 0, at(back(7), 9, 0), None);
            m.quotes[old].note = "First quote".into();
            let old = m.quote(deal, &who, &content, 2, QuoteState::Old, 500, at(back(5), 9, 0), None);
            m.quotes[old].note = "Three stations less".into();
        }
        "Linden School" => {
            m.quotes[q].state = QuoteState::Waiting;
            (m.quotes[q].sent_at, m.quotes[q].seen, m.quotes[q].seen_at) = (None, 0, None);
            m.quotes[q].valid_until = ahead(30);
            m.doings.retain(|d| d.deal_id != Some(deal) || d.kind != DoingKind::Quote);
            m.happened(at(back(3), 9, 20), DoingKind::Quote, &who, Some(deal), true, "Asked a manager for 15% off".into());
        }
        "The Tidewater" => {
            (m.quotes[q].seen, m.quotes[q].seen_at) = (0, None);
            (m.quotes[q].made_at, m.quotes[q].sent_at) = (at(back(7), 10, 30), Some(at(back(7), 11, 0)));
            m.quotes[q].valid_until = ahead(23);
        }
        "Clínica Aurora" => {
            (m.quotes[q].seen, m.quotes[q].seen_at) = (4, Some(at(back(1), 19, 20)));
            (m.quotes[q].made_at, m.quotes[q].sent_at) = (at(back(9), 9, 0), Some(at(back(9), 10, 0)));
            m.quotes[q].valid_until = ahead(18);
        }
        "Three Herons Brewery" => {
            (m.quotes[q].state, m.quotes[q].sent_at, m.quotes[q].seen, m.quotes[q].seen_at) = (QuoteState::Draft, None, 0, None);
            m.quotes[q].made_at = at(back(2), 9, 30);
            m.quotes[q].valid_until = ahead(30);
            m.doings.retain(|d| d.deal_id != Some(deal) || d.kind != DoingKind::Quote);
        }
        _ => m.quotes[q].valid_until = m.quotes[q].valid_until.max(ahead(12)),
    }
    if m.quotes[q].discount_bp > 1_000 && m.quotes[q].sent_at.is_some() {
        (m.quotes[q].approved_by, m.quotes[q].approved_at) = (Some(boss), m.quotes[q].sent_at);
    }
    deal
}

/// A week back and three weeks ahead. What is over was a talk with a customer, so it is written down as one.
fn calendar(m: &mut Made, reps: &[Uuid], boss: Uuid) -> Vec<events::Model> {
    let mut all = Vec::new();
    let mut add = |title: &str,
                   kind,
                   starts_at: DateTime<Utc>,
                   minutes: i64,
                   place: &str,
                   owner: Option<Uuid>,
                   about: Option<(Uuid, Option<Uuid>)>| {
        all.push(events::Model {
            id: Uuid::new_v4(),
            title: title.into(),
            kind,
            starts_at,
            ends_at: starts_at + Duration::minutes(minutes),
            place: place.into(),
            owner_id: owner,
            contact_id: about.map(|a| a.0),
            deal_id: about.and_then(|a| a.1),
        });
    };
    let days: Vec<NaiveDate> = (-7..=21).map(|n| today() + Duration::days(n)).filter(|&d| works(d)).collect();
    for (n, &day) in days.iter().enumerate() {
        match day.weekday() {
            Weekday::Mon => add("Week start", EventKind::Team, at(day, 8, 0), 30, "Meeting room", None, None),
            Weekday::Wed => add("Pipeline review", EventKind::Team, at(day, 14, 30), 45, "Meeting room", None, None),
            Weekday::Fri => add("What we learned this week", EventKind::Team, at(day, 15, 0), 30, "Kitchen", None, None),
            _ => {}
        }
        let rep = n % reps.len();
        let title = format!("One to one with {}", first(SELLERS[rep].0));
        add(&title, EventKind::Team, at(day, 10, 30), 30, "Meeting room", Some(boss), None);
        if n % 3 == 0 {
            add("Numbers for the board", EventKind::Focus, at(day, 13, 0), 60, "", Some(boss), None);
        }
        for (r, &rep) in reps.iter().enumerate() {
            let open: Vec<(usize, Uuid)> = (0..m.contacts.len())
                .filter(|&c| m.contacts[c].owner_id == rep && m.moods.get(&m.contacts[c].id) != Some(&Mood::Cold))
                .filter_map(|c| m.deals.iter().find(|d| d.contact_id == m.contacts[c].id && d.stage.open()).map(|d| (c, d.id)))
                .collect();
            if open.is_empty() {
                continue;
            }
            for slot in [(8, 45), (11, 15), (13, 30), (16, 0)] {
                if m.dice.one_in(3) || (slot.0 == 13 && day.weekday() == Weekday::Wed) {
                    continue;
                }
                let (contact, deal) = m.dice.pick(&open);
                let who = m.contacts[contact].clone();
                let place = m.accounts.iter().find(|a| a.id == who.account_id).map_or(String::new(), |a| format!("{}, {}", a.name, a.city));
                let (title, kind, minutes, place) = match m.dice.from(0, 5) {
                    0 | 1 => ("Look at the quote", EventKind::Video, 45, "Video call".to_string()),
                    2 => ("Show the floor station", EventKind::Video, 30, "Video call".into()),
                    3 | 4 => ("Short call", EventKind::Call, 20, who.phone.clone()),
                    _ => ("Visit and measure", EventKind::Visit, 90, place),
                };
                let starts = at(day, slot.0, slot.1);
                add(title, kind, starts, minutes, &place, Some(rep), Some((who.id, Some(deal))));
                if day < today() {
                    let (kind, words) =
                        if kind == EventKind::Visit { (DoingKind::Meeting, words::MEETINGS) } else { (DoingKind::Call, words::CALLS) };
                    let text = m.dice.pick(words).to_string();
                    m.happened(starts, kind, &who, Some(deal), true, text);
                }
            }
            if (n + r) % 2 == 0 {
                add("Quotes and mail", EventKind::Focus, at(day, 12, 0), 60, "", Some(rep), None);
            }
        }
    }
    all
}

fn tasks(m: &mut Made, reps: &[Uuid]) -> Vec<tasks::Model> {
    const TODO: [&str; 8] = [
        "Send {name} photos of three places like theirs",
        "Ask {name} for the plan of the water lines",
        "Put together the price over five years for {name}",
        "Book the lift for the visit at {name}'s",
        "Ask the workshop about the date for {name}",
        "Send {name} the hygiene report",
        "Find out who signs besides {name}",
        "Thank {name} for the tour",
    ];
    let mut all = Vec::new();
    for &rep in reps {
        let open: Vec<(Uuid, Uuid, String)> = m
            .deals
            .iter()
            .filter(|d| d.owner_id == rep && d.stage.open())
            .filter_map(|d| m.contacts.iter().find(|c| c.id == d.contact_id).map(|c| (d.id, c.id, c.name.clone())))
            .collect();
        for (n, due) in [-2, 0, 0, 1, 3, 6, -1, -3].into_iter().enumerate() {
            let Some((deal, contact, name)) = open.get(n % open.len().max(1)).cloned() else { continue };
            let due_on = if due < 0 { back(-due) } else { working_day(today(), due) };
            all.push(tasks::Model {
                id: Uuid::new_v4(),
                text: TODO[(n + all.len()) % TODO.len()].replace("{name}", first(&name)),
                due_on,
                owner_id: rep,
                contact_id: Some(contact),
                deal_id: Some(deal),
                done_at: (n >= 6).then(|| at(due_on, 15, 30)),
                made_at: at(back(6), 9, n as u32),
            });
        }
    }
    all
}

/// Five sequences with people at different steps. Everything that was due until today is done.
async fn outreach(db: &impl ConnectionTrait, m: &mut Made, reps: &[Uuid]) -> Result<(), DbErr> {
    let busy: HashSet<Uuid> = m.deals.iter().filter(|d| d.stage.open()).map(|d| d.contact_id).collect();
    let mut free = m.contacts.iter().filter(|c| !busy.contains(&c.id) && !STORIES.iter().any(|s| s.name == c.name)).map(|c| c.id).cycle();
    let (mut all, mut steps, mut people, mut sent) = (vec![], vec![], vec![], vec![]);
    for (n, &(name, owner, active, size, plan)) in SEQUENCES.iter().enumerate() {
        let id = Uuid::new_v4();
        let state = if active { Flow::Active } else { Flow::Paused };
        all.push(sequences::Model { id, name: name.into(), owner_id: reps[owner], state, made_at: at(back(60 - n as i32), 9, 0) });
        let mine: Vec<sequence_steps::Model> = plan
            .iter()
            .enumerate()
            .map(|(place, &(day, kind, title, title_b, text))| sequence_steps::Model {
                id: Uuid::new_v4(),
                sequence_id: id,
                place: place as i32,
                day,
                kind,
                title: title.into(),
                title_b: title_b.map(Into::into),
                text: text.into(),
            })
            .collect();
        for k in 0..size {
            let contact_id = free.next().expect("there are contacts without a deal");
            let started_on = back((k * 23 / size) as i32 + 1);
            let mut e = enrolments::Model {
                id: Uuid::new_v4(),
                sequence_id: id,
                contact_id,
                started_on,
                done: 0,
                state: Way::Running,
                changed_at: at(started_on, 8, 0),
            };
            for s in &mine {
                let day = working_day(started_on, s.day);
                if day > today() || e.state != Way::Running {
                    break;
                }
                let when = at(day, 8, 5).min(m.now);
                let mail = s.kind == StepKind::Email;
                let variant_b = s.title_b.is_some() && contact_id.as_u128() % 2 == 1;
                // The second subject works a little better.
                let opened = mail && m.dice.from(1, 100) <= if variant_b { 78 } else { 60 };
                let answered = opened && m.dice.one_in(4) && day < today();
                sent.push(sendings::Model {
                    id: Uuid::new_v4(),
                    step_id: s.id,
                    enrolment_id: e.id,
                    variant_b,
                    at: when,
                    opened_at: opened.then(|| (when + Duration::hours(3)).min(m.now)),
                    answered_at: answered.then(|| (when + Duration::hours(7)).min(m.now)),
                });
                (e.done, e.changed_at) = (s.place + 1, when);
                if answered {
                    e.state = if m.dice.one_in(3) { Way::Booked } else { Way::Answered };
                } else if s.place + 1 == mine.len() as i32 && (!mail || working_day(day, 5) <= today()) {
                    e.state = Way::Finished;
                }
            }
            people.push(e);
        }
        steps.extend(mine);
    }
    save(db, all).await?;
    save(db, steps).await?;
    save(db, people).await?;
    save(db, sent).await
}

/// What is under the bell when somebody comes in for the first time.
fn notices(m: &Made, reps: &[Uuid], boss: Uuid) -> Vec<notices::Model> {
    let mut all = Vec::new();
    let mut add = |person_id, at, title: String, text: String, link: String, read: bool| {
        all.push(notices::Model { id: Uuid::new_v4(), person_id, at, title, text, link, read_at: read.then_some(at) });
    };
    let title = |d: &deals::Model| {
        let account = m.accounts.iter().find(|a| a.id == d.account_id).map_or("", |a| a.name.as_str());
        format!("{account}, {}", d.name)
    };
    let find = |account: &str, state: QuoteState| {
        let account = m.accounts.iter().find(|a| a.name == account)?;
        let d = m.deals.iter().find(|d| d.account_id == account.id && d.stage.open())?;
        m.quotes.iter().find(|q| q.deal_id == d.id && q.state == state).map(|q| (d, q))
    };
    if let Some((d, q)) = find("Linden School", QuoteState::Waiting) {
        let text = format!("{}: 15% off, {} in all", title(d), eur(d.cents));
        add(boss, at(back(3), 9, 20), "A discount waits for you".into(), text, format!("/quotes/{}", q.id), false);
    }
    if let Some((d, q)) = find("Northline Energy", QuoteState::Signed) {
        let who = q.signed_name.clone().unwrap_or_default();
        let text = format!("{} is waiting for your name", title(d));
        add(d.owner_id, at(back(2), 13, 2), format!("{who} signed"), text, format!("/quotes/{}", q.id), false);
    }
    if let Some((d, q)) = find("Clínica Aurora", QuoteState::Sent) {
        let text = format!("{}, for the fourth time", title(d));
        add(d.owner_id, at(back(1), 19, 20), "Somebody opened the quote".into(), text, format!("/quotes/{}", q.id), false);
    }
    let mut won: Vec<&deals::Model> = m.deals.iter().filter(|d| d.stage == Stage::Won).collect();
    won.sort_by_key(|d| std::cmp::Reverse(d.closed_at));
    for d in won.iter().take(5) {
        let when = d.closed_at.unwrap_or(m.now);
        let name = reps.iter().position(|&r| r == d.owner_id).map_or("Somebody", |n| SELLERS[n].0);
        for &person in reps.iter().chain([&boss]).filter(|&&p| p != d.owner_id) {
            add(person, when, format!("{name} won {}", title(d)), eur(d.cents), format!("/deals/{}", d.id), true);
        }
    }
    all
}
