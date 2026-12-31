//! The whole server against a real database: DATABASE_URL="postgres://…" cargo test
//! Every test makes a database of its own and removes it, so they can run side by side.
use crate::config::Config;
use crate::live::{self, News};
use crate::robot;
use crate::state::App;
use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode, header};
use http_body_util::BodyExt;
use sea_orm::{ConnectionTrait, Database};
use serde_json::{Value, json};
use tokio::sync::{broadcast, watch};
use tower::ServiceExt;

const PASSWORD: &str = "for-tests-only";

struct World {
    web: Router,
    app: App,
    _stop: watch::Sender<bool>,
    admin: String,
    name: String,
}

/// None when there is no database to test with.
async fn world() -> Option<World> {
    let Ok(admin) = std::env::var("DATABASE_URL") else {
        eprintln!("skipped: DATABASE_URL is not set");
        return None;
    };
    let name = format!("test_{}", uuid::Uuid::new_v4().simple());
    Database::connect(&admin).await.unwrap().execute_unprepared(&format!("CREATE DATABASE {name}")).await.unwrap();
    let url = format!("{}/{name}", admin.rsplit_once('/').unwrap().0);
    let config = Config { database_url: url.clone(), port: 0, cookie_secure: false, demo_password: Some(PASSWORD.into()) };
    let db = Database::connect(&url).await.unwrap();
    crate::prepare(&db, &config).await.unwrap();
    let (_stop, stopping) = watch::channel(false);
    let app = App { db, config: config.into(), news: broadcast::channel(64).0, stopping };
    Some(World { web: crate::routes::all(app.clone()), app, _stop, admin, name })
}

impl World {
    async fn end(self) {
        self.app.db.close().await.unwrap();
        let admin = Database::connect(&self.admin).await.unwrap();
        admin.execute_unprepared(&format!("DROP DATABASE {} WITH (FORCE)", self.name)).await.unwrap();
    }

    async fn raw(&self, cookie: &str, method: &str, path: &str, body: Value) -> (StatusCode, Option<String>, Vec<u8>) {
        let ask = Request::builder()
            .method(method)
            .uri(format!("/api{path}"))
            .header(header::COOKIE, cookie)
            .header(header::CONTENT_TYPE, "application/json");
        let body = if body.is_null() { Body::empty() } else { Body::from(body.to_string()) };
        let answer = self.web.clone().oneshot(ask.body(body).unwrap()).await.unwrap();
        let cookie = answer.headers().get(header::SET_COOKIE).map(|c| c.to_str().unwrap().split(';').next().unwrap().to_string());
        (answer.status(), cookie, answer.into_body().collect().await.unwrap().to_bytes().to_vec())
    }

    async fn ask(&self, cookie: &str, method: &str, path: &str, body: Value) -> (StatusCode, Value) {
        let (status, _, bytes) = self.raw(cookie, method, path, body).await;
        (status, serde_json::from_slice(&bytes).unwrap_or_else(|_| panic!("{method} {path}: {}", String::from_utf8_lossy(&bytes))))
    }

    async fn ok(&self, cookie: &str, method: &str, path: &str, body: Value) -> Value {
        let (status, value) = self.ask(cookie, method, path, body).await;
        assert_eq!(status, StatusCode::OK, "{method} {path}: {value}");
        value
    }

    async fn no(&self, cookie: &str, method: &str, path: &str, body: Value) -> (u16, Value) {
        let (status, value) = self.ask(cookie, method, path, body).await;
        (status.as_u16(), value["field"].clone())
    }

    async fn get(&self, cookie: &str, path: &str) -> Value {
        self.ok(cookie, "GET", path, Value::Null).await
    }

    async fn enter(&self, name: &str) -> String {
        let who = json!({ "email": format!("{name}@saltmere.test"), "password": PASSWORD });
        let (status, cookie, _) = self.raw("", "POST", "/session", who).await;
        assert_eq!(status, StatusCode::OK);
        cookie.unwrap()
    }

    /// The open deal of a company.
    async fn deal(&self, cookie: &str, account: &str) -> Value {
        let deals = self.get(cookie, "/deals").await;
        let id = find(&deals, "account", account)["id"].as_str().unwrap().to_string();
        self.get(cookie, &format!("/deals/{id}")).await
    }

    async fn contact(&self, cookie: &str, name: &str) -> Value {
        find(&self.get(cookie, "/contacts").await, "name", name).clone()
    }

    async fn bell(&self, cookie: &str) -> String {
        self.get(cookie, "/notices").await[0]["title"].as_str().unwrap().into()
    }
}

fn find<'a>(list: &'a Value, key: &str, value: &str) -> &'a Value {
    list.as_array().unwrap().iter().find(|v| v[key] == value).unwrap_or_else(|| panic!("no {key} {value}"))
}

fn sum(list: &Value, key: &str) -> i64 {
    list.as_array().unwrap().iter().map(|v| v[key].as_i64().unwrap()).sum()
}

fn text<'a>(v: &'a Value, key: &str) -> &'a str {
    v[key].as_str().unwrap_or_else(|| panic!("no text {key} in {v}"))
}

fn id_of(start: &Value, name: &str) -> String {
    text(find(&start["people"], "name", name), "id").into()
}

#[tokio::test]
async fn nobody_comes_in_without_an_account() {
    let Some(w) = world().await else { return };
    for (method, path) in [
        ("GET", "/start"),
        ("GET", "/figures"),
        ("GET", "/contacts"),
        ("GET", "/accounts"),
        ("GET", "/deals"),
        ("GET", "/mail"),
        ("GET", "/tasks"),
        ("GET", "/sequences"),
        ("GET", "/events?from=2026-01-01&to=2026-01-02"),
        ("GET", "/notices"),
        ("GET", "/live"),
        ("GET", "/search?q=a"),
        ("POST", "/sample"),
    ] {
        let (status, cookie, _) = w.raw("alpenglow=made-up", method, path, Value::Null).await;
        // The browser is told to forget the cookie, or it would never show the front page again.
        assert_eq!((status, cookie.as_deref()), (StatusCode::UNAUTHORIZED, Some("alpenglow=")), "{path}");
    }
    assert_eq!(w.raw("", "GET", "/ready", Value::Null).await.0, StatusCode::OK);
    let wrong = json!({ "email": "maya@saltmere.test", "password": "wrong" });
    for _ in 0..8 {
        let (status, body) = w.ask("", "POST", "/session", wrong.clone()).await;
        assert_eq!((status, &body["field"]), (StatusCode::UNPROCESSABLE_ENTITY, &json!("password")));
    }
    assert_eq!(w.ask("", "POST", "/session", wrong).await.0, StatusCode::TOO_MANY_REQUESTS);
    let me = w.enter("idris").await;
    w.ok(&me, "DELETE", "/session", Value::Null).await;
    assert_eq!(w.ask(&me, "GET", "/start", Value::Null).await.0, StatusCode::UNAUTHORIZED);
    w.end().await;
}

#[tokio::test]
async fn the_figures_agree_everywhere() {
    let Some(w) = world().await else { return };
    let me = w.enter("maya").await;
    let start = w.get(&me, "/start").await;
    assert_eq!(start["quarters"].as_array().unwrap().len(), 5);
    for q in start["quarters"].as_array().unwrap() {
        let quarter = text(q, "starts");
        let f = w.get(&me, &format!("/figures?quarter={quarter}")).await["figures"].clone();
        let won = f["won"].as_i64().unwrap();
        assert!(won > 20_000_000, "{quarter}: {won}");
        assert_eq!(sum(&f["sellers"], "won"), won, "{quarter}");
        assert_eq!(f["days"].as_array().unwrap().last().unwrap()["won"], won);
        let deals = w.get(&me, &format!("/deals?quarter={quarter}")).await;
        let listed: i64 = deals.as_array().unwrap().iter().filter(|d| d["stage"] == "won").map(|d| d["cents"].as_i64().unwrap()).sum();
        assert_eq!(listed, won, "{quarter}");
        let mut alone = 0;
        for p in f["sellers"].as_array().unwrap() {
            let mine = w.get(&me, &format!("/figures?quarter={quarter}&who={}", text(p, "id"))).await["figures"].clone();
            alone += mine["won"].as_i64().unwrap();
            assert_eq!(mine["quota"], p["quota"]);
        }
        assert_eq!(alone, won);
    }
    let now = w.get(&me, "/figures").await["figures"].clone();
    let open = w.get(&me, "/deals").await;
    let open: Vec<&Value> = open.as_array().unwrap().iter().filter(|d| d["closedOn"].is_null()).collect();
    assert_eq!(sum(&now["stages"], "open") as usize, open.len());
    assert_eq!(now["open"]["value"].as_i64().unwrap(), open.iter().map(|d| d["cents"].as_i64().unwrap()).sum::<i64>());
    // The sample has something of everything.
    for stage in ["lead", "qualified", "proposal", "terms"] {
        assert!(open.iter().filter(|d| d["stage"] == stage).count() >= 6, "{stage}");
    }
    let contacts = w.get(&me, "/contacts").await;
    for heat in ["warm", "mild", "cold"] {
        assert!(contacts.as_array().unwrap().iter().filter(|c| c["warmth"]["heat"] == heat).count() >= 12, "{heat}");
    }
    assert_eq!(w.no(&me, "GET", "/figures?quarter=2020-01-02", Value::Null).await.0, 400);
    w.end().await;
}

#[tokio::test]
async fn a_deal_goes_from_the_first_talk_to_the_signature() {
    let Some(w) = world().await else { return };
    let (idris, clara, maya) = (w.enter("idris").await, w.enter("clara").await, w.enter("maya").await);
    let start = w.get(&idris, "/start").await;
    let (me, today) = (id_of(&start, "Idris Okonjo"), text(&start, "today").to_string());
    let ines = w.contact(&idris, "Ines Duarte").await;
    let new = json!({ "name": "Pool house", "contactId": ines["id"], "ownerId": me, "source": "referral", "cents": 2_000_000, "closesOn": today });
    let page = w.ok(&idris, "POST", "/deals", new.clone()).await;
    let id = text(&page["deal"], "id").to_string();
    assert_eq!((page["deal"]["stage"].clone(), page["deal"]["account"].clone()), (json!("lead"), json!("Casa Verde")));

    // What is wrong is said next to the right field, and others keep their hands off.
    let with = |key: &str, value: Value| {
        let mut b = new.clone();
        b[key] = value;
        b
    };
    for (key, value) in [("name", json!(" ")), ("cents", json!(0)), ("closesOn", json!("2020-01-01")), ("contactId", json!(me))] {
        assert_eq!(w.no(&idris, "POST", "/deals", with(key, value)).await, (422, json!(key)));
    }
    assert_eq!(w.no(&clara, "PUT", &format!("/deals/{id}"), json!({ "name": "Mine now" })).await.0, 403);
    assert_eq!(w.no(&idris, "PUT", &format!("/deals/{id}"), json!({ "ownerId": id_of(&start, "Clara Voss") })).await.0, 403);
    let step = |from: &str, to: &str| json!({ "from": from, "to": to });
    assert_eq!(w.no(&idris, "POST", &format!("/deals/{id}/stage"), step("terms", "won")).await.0, 409);
    assert_eq!(w.no(&idris, "POST", &format!("/deals/{id}/stage"), step("lead", "lost")).await, (422, json!("why")));
    w.ok(&idris, "POST", &format!("/deals/{id}/stage"), step("lead", "qualified")).await;

    // The first quote is a suggestion. A small discount goes out at once.
    let page = w.ok(&idris, "POST", &format!("/deals/{id}/quotes"), json!({ "note": "" })).await;
    let quote = page["quote"].clone();
    let q = text(&quote, "id").to_string();
    assert_eq!((quote["version"].clone(), quote["state"].clone()), (json!(1), json!("draft")));
    assert_eq!(page["deal"]["cents"], quote["total"]);
    let save = |discount: i64| {
        json!({ "lines": [{ "name": "Floor station", "detail": "", "qty": 4, "cents": 250_000 }, { "name": "Fitting", "detail": "", "qty": 1, "cents": 100_000 }],
            "discountBp": discount, "terms": "Pay in 30 days", "validUntil": today })
    };
    assert_eq!(w.no(&idris, "PUT", &format!("/quotes/{q}"), save(3_100)).await, (422, json!("discountBp")));
    let page = w.ok(&idris, "PUT", &format!("/quotes/{q}"), save(2_000)).await;
    assert_eq!(
        (page["quote"]["sum"].clone(), page["quote"]["discount"].clone(), page["deal"]["cents"].clone()),
        (json!(1_100_000), json!(220_000), json!(880_000))
    );
    assert_eq!(w.no(&idris, "PUT", &format!("/deals/{id}"), json!({ "cents": 5_000_000 })).await, (422, json!("cents")));

    // Twenty percent waits for Maya. Nobody outside sees it until then.
    let link = format!("/sign/{}", text(&quote, "token"));
    assert_eq!(w.ok(&idris, "POST", &format!("/quotes/{q}/send"), Value::Null).await["quote"]["state"], "waiting");
    assert_eq!(w.ask("", "GET", &link, Value::Null).await.0, StatusCode::NOT_FOUND);
    assert_eq!(w.no(&idris, "POST", &format!("/quotes/{q}/send"), Value::Null).await.0, 409);
    assert_eq!(w.bell(&maya).await, "A discount waits for you");
    let page = w.ok(&maya, "POST", &format!("/quotes/{q}/send"), Value::Null).await;
    assert_eq!((page["quote"]["state"].clone(), page["deal"]["stage"].clone()), (json!("sent"), json!("proposal")));
    assert_eq!(w.bell(&idris).await, "Your discount is allowed");

    // The customer looks two times and signs. When we look, it does not count.
    w.get(&idris, &link).await;
    w.get("", &link).await;
    let page = w.get("", &link).await;
    assert_eq!(
        (page["quote"]["seen"].clone(), page["quote"]["token"].clone(), page["customer"].clone()),
        (json!(2), Value::Null, json!("Casa Verde"))
    );
    assert!(w.bell(&idris).await.ends_with("opened the quote"));
    assert_eq!(w.no("", "POST", &link, json!({ "name": "Ines" })).await, (422, json!("name")));
    assert_eq!(w.no(&idris, "POST", &format!("/quotes/{q}/countersign"), Value::Null).await.0, 409);
    w.ok("", "POST", &link, json!({ "name": "Ines Duarte" })).await;
    assert_eq!(w.no("", "POST", &link, json!({ "name": "Ines Duarte" })).await.0, 409);
    assert_eq!(w.no(&idris, "POST", &format!("/deals/{id}/quotes"), json!({ "note": "New" })).await.0, 409);
    assert_eq!(w.get(&idris, &format!("/deals/{id}")).await["advice"]["title"], "Sign it too");
    let before = w.get(&idris, "/figures").await["figures"]["won"].as_i64().unwrap();
    let page = w.ok(&idris, "POST", &format!("/quotes/{q}/countersign"), Value::Null).await;
    assert_eq!((page["quote"]["state"].clone(), page["deal"]["stage"].clone()), (json!("done"), json!("won")));
    assert_eq!(w.get(&idris, "/figures").await["figures"]["won"].as_i64().unwrap(), before + 880_000);
    assert_eq!(w.bell(&clara).await, "Idris Okonjo won Casa Verde, Pool house");
    for path in [format!("/quotes/{q}/pdf"), format!("{link}/pdf")] {
        let (status, _, bytes) = w.raw(&idris, "GET", &path, Value::Null).await;
        assert!(status == StatusCode::OK && bytes.starts_with(b"%PDF"), "{path}");
    }
    // Only a manager opens it again.
    assert_eq!(w.no(&idris, "POST", &format!("/deals/{id}/stage"), step("won", "terms")).await.0, 403);
    assert_eq!(w.ok(&maya, "POST", &format!("/deals/{id}/stage"), step("won", "terms")).await["deal"]["closedOn"], Value::Null);
    w.end().await;
}

#[tokio::test]
async fn a_new_version_takes_the_place_of_the_old_one() {
    let Some(w) = world().await else { return };
    let me = w.enter("yuki").await;
    let deal = w.deal(&me, "Clínica Aurora").await;
    assert!(text(&deal["advice"], "title").starts_with("Ask "), "{}", deal["advice"]);
    assert_eq!(deal["quote"]["seen"], 4);
    let old = format!("/sign/{}", text(&deal["quote"], "token"));
    let page = w.ok(&me, "POST", &format!("/deals/{}/quotes", text(&deal["deal"], "id")), json!({ "note": "Two rooms less" })).await;
    assert_eq!((page["quote"]["version"].clone(), page["versions"].as_array().unwrap().len()), (json!(2), 2));
    assert_eq!(page["quote"]["lines"], deal["quote"]["lines"]);
    assert_eq!(w.get("", &old).await["quote"]["state"], "old");
    assert_eq!(w.no("", "POST", &old, json!({ "name": "Teresa Falcão" })).await.0, 409);
    // Who decides comes from the same company.
    let path = format!("/deals/{}/people", text(&deal["deal"], "id"));
    let stranger = w.contact(&me, "Ines Duarte").await;
    assert_eq!(w.no(&me, "PUT", &path, json!([{ "contactId": stranger["id"], "part": "signer" }])).await, (422, json!("people")));
    let page = w.ok(&me, "PUT", &path, json!([{ "contactId": deal["deal"]["contactId"], "part": "user" }])).await;
    assert_eq!(page["people"].as_array().unwrap().len(), 1);
    w.end().await;
}

#[tokio::test]
async fn an_answer_makes_a_customer_warmer() {
    let Some(w) = world().await else { return };
    let (yuki, idris) = (w.enter("yuki").await, w.enter("idris").await);
    let was = w.contact(&yuki, "Henrike Baum").await;
    assert_eq!(was["warmth"]["heat"], "cold", "{was}");
    let page = w.get(&yuki, &format!("/contacts/{}", text(&was, "id"))).await;
    let mail = text(&page["threads"][0], "id").to_string();
    assert_eq!(w.no(&idris, "POST", &format!("/mail/{mail}"), json!({ "text": "Hello" })).await.0, 403);
    w.ok(&yuki, "POST", &format!("/mail/{mail}"), json!({ "text": "Hello Henrike,\n\nis Wednesday still good?" })).await;
    robot::answer(&w.app.db, mail.parse().unwrap()).await.unwrap();
    let thread = w.get(&yuki, &format!("/mail/{mail}")).await;
    assert_eq!((thread["thread"]["unread"].clone(), thread["thread"]["theirs"].clone()), (json!(true), json!(true)));
    assert_eq!(thread["mails"].as_array().unwrap().len(), 5);
    assert_eq!(w.bell(&yuki).await, "Henrike Baum answered");
    let now = w.contact(&yuki, "Henrike Baum").await;
    assert!(now["warmth"]["score"].as_i64() > was["warmth"]["score"].as_i64().map(|s| s + 25), "{was} {now}");
    // One answer for one story: the second time nothing comes.
    robot::answer(&w.app.db, mail.parse().unwrap()).await.unwrap();
    assert_eq!(w.get(&yuki, &format!("/mail/{mail}")).await["mails"].as_array().unwrap().len(), 5);
    // Asleep until tomorrow, and awake again when the day has come.
    let tomorrow = chrono::Utc::now().date_naive() + chrono::Duration::days(1);
    let asleep = w.ok(&yuki, "PUT", &format!("/mail/{mail}"), json!({ "sleepsOn": tomorrow, "unread": false, "starred": true })).await;
    assert_eq!((asleep["thread"]["sleepsOn"].clone(), asleep["thread"]["starred"].clone()), (json!(tomorrow), json!(true)));
    robot::round(&w.app.db, tomorrow).await.unwrap();
    let awake = w.get(&yuki, &format!("/mail/{mail}")).await;
    assert_eq!((awake["thread"]["sleepsOn"].clone(), awake["thread"]["unread"].clone()), (Value::Null, json!(true)));
    w.end().await;
}

#[tokio::test]
async fn a_sequence_goes_on_until_somebody_answers() {
    let Some(w) = world().await else { return };
    let (owen, clara) = (w.enter("owen").await, w.enter("clara").await);
    assert_eq!(robot::round(&w.app.db, crate::books::today()).await.unwrap(), 0, "the sample starts with everything done");
    let steps = json!([
        { "day": 0, "kind": "email", "title": "Hello {name}", "titleB": "Water for {company}", "text": "Hello {name},\n\nhow is {company}?" },
        { "day": 2, "kind": "call", "title": "Call {name}", "titleB": null, "text": "" },
        { "day": 4, "kind": "email", "title": "Last one", "titleB": null, "text": "Hello {name},\n\nbye." }
    ]);
    let mut wrong = steps.clone();
    wrong[1]["day"] = json!(0);
    assert_eq!(w.no(&owen, "POST", "/sequences", json!({ "name": "Tests", "steps": wrong })).await, (422, json!("steps")));
    let page = w.ok(&owen, "POST", "/sequences", json!({ "name": "Tests", "steps": steps })).await;
    let path = format!("/sequences/{}", text(&page["sequence"], "id"));
    let (salma, sanne) = (w.contact(&owen, "Salma Idrissi").await, w.contact(&owen, "Sanne Visser").await);
    let both = json!({ "contactIds": [salma["id"], sanne["id"]] });
    assert_eq!(w.no(&clara, "POST", &format!("{path}/people"), both.clone()).await.0, 403);
    w.ok(&owen, "POST", &format!("{path}/people"), both.clone()).await;
    assert_eq!(w.ok(&owen, "POST", &format!("{path}/people"), both).await["people"].as_array().unwrap().len(), 2);

    // A Monday that is still to come, so weekends do not get in the way.
    let mut monday = crate::books::today() + chrono::Duration::days(7);
    while chrono::Datelike::weekday(&monday) != chrono::Weekday::Mon {
        monday += chrono::Duration::days(1);
    }
    w.app
        .db
        .execute_unprepared(&format!("UPDATE enrolments SET started_on = '{monday}' WHERE started_on = CURRENT_DATE AND done = 0"))
        .await
        .unwrap();
    w.app.db.execute_unprepared("UPDATE sequences SET state = 'paused' WHERE name <> 'Tests'").await.unwrap();
    let day = |n: i64| monday + chrono::Duration::days(n);
    assert_eq!(robot::round(&w.app.db, day(0)).await.unwrap(), 2);
    let page = w.get(&owen, &path).await;
    assert_eq!((page["steps"][0]["all"]["sent"].clone(), page["steps"][1]["waiting"].clone()), (json!(2), json!(2)));
    let mails = w.get(&owen, "/mail").await;
    let sent = mails.as_array().unwrap().iter().find(|t| t["who"]["name"] == "Salma Idrissi" && t["answered"] == false).unwrap();
    assert!(["Hello Salma", "Water for Dar Zitoun"].contains(&text(sent, "subject")), "{sent}");
    assert!(text(sent, "last").contains("how is Dar Zitoun?"));

    // Salma answers in her other mail, so only Sanne gets a call. The step was "done" later than the test days, so set it back.
    w.ok(&owen, "POST", &format!("/mail/{}", text(find(&mails, "subject", "In the sun all day"), "id")), json!({ "text": "Hello" })).await;
    robot::answer(&w.app.db, text(find(&mails, "subject", "In the sun all day"), "id").parse().unwrap()).await.unwrap();
    assert_eq!(robot::round(&w.app.db, day(1)).await.unwrap(), 0);
    assert_eq!(robot::round(&w.app.db, day(2)).await.unwrap(), 1);
    let page = w.get(&owen, &path).await;
    assert_eq!((page["sequence"]["answered"].clone(), page["sequence"]["running"].clone()), (json!(1), json!(1)));
    let tasks = w.get(&owen, "/tasks").await;
    assert_eq!(find(&tasks, "text", "Call Sanne")["dueOn"], json!(day(2)));
    let page = w.ok(&owen, "DELETE", &format!("{path}/people/{}", text(&sanne, "id")), Value::Null).await;
    assert_eq!(page["sequence"]["running"], 0);
    w.end().await;
}

#[tokio::test]
async fn contacts_events_tasks_and_promises() {
    let Some(w) = world().await else { return };
    let (mateo, maya) = (w.enter("mateo").await, w.enter("maya").await);
    let start = w.get(&mateo, "/start").await;
    let me = id_of(&start, "Mateo Ferrer");
    let new = json!({ "name": "Ada Dahl", "email": "Ada@Library.test", "phone": "", "job": "Librarian", "zone": "Europe/Dublin", "tags": ["Books", "Books"],
        "ownerId": me, "account": { "name": "Quiet Corner Library", "trade": "school", "city": "Cork", "country": "Ireland", "size": 90 } });
    let page = w.ok(&mateo, "POST", "/contacts", new.clone()).await;
    let c = page["contact"].clone();
    assert_eq!(
        (c["email"].clone(), c["tags"].clone(), c["warmth"]["score"].clone()),
        (json!("ada@library.test"), json!(["Books"]), json!(0))
    );
    assert_eq!(w.no(&mateo, "POST", "/contacts", new).await, (422, json!("email")));
    let path = format!("/contacts/{}", text(&c, "id"));
    let page = w.ok(&mateo, "POST", &format!("{path}/doings"), json!({ "kind": "call", "text": "Nice talk" })).await;
    assert!(page["contact"]["warmth"]["score"].as_i64().unwrap() > 50);
    assert_eq!(page["weeks"].as_array().unwrap().last().unwrap()["talks"], 1);
    assert_eq!(w.no(&mateo, "POST", &format!("{path}/doings"), json!({ "kind": "won", "text": "Ha" })).await.0, 400);
    assert_eq!(w.ok(&maya, "PUT", &format!("{path}/follow"), json!({ "on": true })).await["contact"]["following"], true);
    assert_eq!(w.get(&mateo, &format!("/accounts/{}", text(&c, "accountId"))).await["account"]["contacts"], 1);

    let when = chrono::Utc::now() + chrono::Duration::hours(3);
    let event = json!({ "title": "Coffee", "kind": "visit", "startsAt": when, "endsAt": when + chrono::Duration::hours(1), "place": "Cork", "ownerId": me, "contactId": c["id"], "dealId": null });
    let e = w.ok(&mateo, "POST", "/events", event.clone()).await;
    assert_eq!(w.get(&mateo, &path).await["next"]["title"], "Coffee");
    let mut team = event.clone();
    team["ownerId"] = Value::Null;
    assert_eq!(w.no(&mateo, "POST", "/events", team).await.0, 403);
    w.ok(&mateo, "DELETE", &format!("/events/{}", text(&e, "id")), Value::Null).await;
    assert_eq!(w.get(&mateo, &path).await["next"], Value::Null);

    let task =
        w.ok(&maya, "POST", "/tasks", json!({ "text": "Call Ada", "dueOn": start["today"], "ownerId": me, "contactId": c["id"] })).await;
    assert_eq!(w.bell(&mateo).await, "Maya Lindqvist gave you a task");
    assert!(w.ok(&mateo, "PUT", &format!("/tasks/{}", text(&task, "id")), json!({ "done": true })).await["doneAt"].is_string());

    let page = w.ok(&mateo, "PUT", "/promise", json!({ "cents": 12_345_600, "note": "Sure" })).await;
    assert_eq!(find(&page["figures"]["sellers"], "id", &me)["promise"], 12_345_600);
    assert_eq!(w.no(&maya, "PUT", "/promise", json!({ "cents": 1, "note": "" })).await.0, 400);

    let hits = w.get(&mateo, "/search?q=casa%20verde").await;
    assert_eq!((hits["companies"][0]["title"].clone(), hits["deals"].as_array().unwrap().is_empty()), (json!("Casa Verde"), false));
    assert_eq!(w.get(&mateo, "/search?q=%25").await["contacts"], json!([]));
    w.end().await;
}

#[tokio::test]
async fn news_comes_only_when_it_is_saved_and_the_sample_starts_again() {
    use sea_orm::TransactionTrait;
    let Some(w) = world().await else { return };
    let mut news = w.app.news.subscribe();
    let line = tokio::spawn(live::listen(w.app.clone()));
    tokio::time::sleep(std::time::Duration::from_millis(400)).await;
    let nobody = uuid::Uuid::nil();
    let tx = w.app.db.begin().await.unwrap();
    live::tell(&tx, &News::changed(nobody, &[live::Tag::Mail])).await.unwrap();
    tx.rollback().await.unwrap();
    let tx = w.app.db.begin().await.unwrap();
    live::tell(&tx, &News::changed(nobody, &[live::Tag::Deal])).await.unwrap();
    tx.commit().await.unwrap();
    let got = tokio::time::timeout(std::time::Duration::from_secs(3), news.recv()).await.unwrap().unwrap();
    assert_eq!(got.tags, [live::Tag::Deal]);
    line.abort();

    let (idris, maya) = (w.enter("idris").await, w.enter("maya").await);
    assert_eq!(w.ask(&idris, "POST", "/sample", Value::Null).await.0, StatusCode::FORBIDDEN);
    let was = w.get(&maya, "/figures").await["figures"]["won"].clone();
    let (status, cookie, _) = w.raw(&maya, "POST", "/sample", Value::Null).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(w.get(&cookie.unwrap(), "/figures").await["figures"]["won"], was);
    assert_eq!(w.ask(&idris, "GET", "/start", Value::Null).await.0, StatusCode::UNAUTHORIZED);
    w.end().await;
}
