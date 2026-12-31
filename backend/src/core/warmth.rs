//! How warm a customer is, from 0 to 100. It is counted from what really happened: when we last heard from them, how fast they
//! answer, and how often we spoke. The page behind a customer takes its light from this number.
use crate::core::kinds::DoingKind;
use chrono::{DateTime, Duration, Utc};
use serde::Serialize;
use ts_rs::TS;

/// After this many days without a word, the first part is worth half.
const HALF_LIFE: f64 = 21.0;
/// How far back answers and talks count.
const MAILS: i64 = 120;
const TALKS: i64 = 90;

#[derive(Clone, Copy, Debug)]
pub struct Touch {
    pub at: DateTime<Utc>,
    pub kind: DoingKind,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export, export_to = "types.ts")]
pub enum Heat {
    Warm,
    Mild,
    Cold,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Warmth {
    pub score: i64,
    pub heat: Heat,
    /// The score 30 days ago.
    pub before: i64,
    /// The three parts, each from 0 to 100.
    pub recent: i64,
    pub answers: i64,
    pub talks: i64,
    /// Days since we last heard from them. None is never.
    pub quiet: Option<i64>,
    /// One sentence that says why.
    pub why: String,
}

fn heard(kind: DoingKind) -> bool {
    matches!(kind, DoingKind::Got | DoingKind::Call | DoingKind::Meeting)
}

/// Hours until they answered, for each time we wrote and it was their turn. None is no answer.
fn answers(touches: &[Touch], now: DateTime<Utc>) -> Vec<Option<i64>> {
    let mails: Vec<&Touch> = touches
        .iter()
        .filter(|t| matches!(t.kind, DoingKind::Got | DoingKind::Sent) && t.at <= now && t.at > now - Duration::days(MAILS))
        .collect();
    let mut found = Vec::new();
    for (i, mail) in mails.iter().enumerate() {
        // Two mails from us in a row are one question.
        if mail.kind != DoingKind::Sent || i.checked_sub(1).is_some_and(|p| mails[p].kind == DoingKind::Sent) {
            continue;
        }
        match mails[i..].iter().find(|t| t.kind == DoingKind::Got) {
            Some(answer) => found.push(Some((answer.at - mail.at).num_hours())),
            None if now - mail.at > Duration::days(3) => found.push(None),
            None => {} // they still have time
        }
    }
    found
}

fn speed(hours: Option<i64>) -> i64 {
    match hours {
        None => 0,
        Some(h) if h <= 24 => 100,
        Some(h) if h <= 72 => 80,
        Some(h) if h <= 168 => 55,
        Some(_) => 25,
    }
}

struct Parts {
    recent: i64,
    answers: i64,
    talks: i64,
    quiet: Option<i64>,
    talked: usize,
    usual: Option<i64>,
}

impl Parts {
    fn at(touches: &[Touch], now: DateTime<Utc>) -> Self {
        let last = touches.iter().filter(|t| heard(t.kind) && t.at <= now).map(|t| t.at).max();
        let quiet = last.map(|at| (now - at).num_days());
        let recent = quiet.map_or(0, |d| (100.0 * 0.5_f64.powf(d as f64 / HALF_LIFE)).round() as i64);
        let talked = touches
            .iter()
            .filter(|t| matches!(t.kind, DoingKind::Call | DoingKind::Meeting) && t.at <= now && t.at > now - Duration::days(TALKS))
            .count();
        let talks = [0, 45, 70, 88, 100][talked.min(4)];
        let times = answers(touches, now);
        let mut known: Vec<i64> = times.iter().flatten().copied().collect();
        known.sort_unstable();
        let answers = match times.len() as i64 {
            0 => recent, // we never asked by mail, so the last talk has to speak for it
            n => times.iter().map(|&t| speed(t)).sum::<i64>() / n,
        };
        Self { recent, answers, talks, quiet, talked, usual: known.get(known.len() / 2).copied() }
    }

    fn score(&self) -> i64 {
        (self.recent * 5 + self.answers * 3 + self.talks * 2 + 5) / 10
    }

    fn why(&self) -> String {
        let Some(quiet) = self.quiet else { return "We have never heard from them.".into() };
        let answer = match self.usual {
            Some(h) if h <= 24 => "Answers within a day",
            Some(h) if h <= 72 => "Answers within three days",
            Some(_) => "Takes a week or more to answer",
            None => "Has not answered a mail lately",
        };
        let talk = match self.talked {
            0 => format!("no talk in {TALKS} days"),
            1 => format!("one talk in {TALKS} days"),
            n => format!("{n} talks in {TALKS} days"),
        };
        let last = match quiet {
            0 => "today".into(),
            1 => "yesterday".into(),
            n => format!("{n} days ago"),
        };
        format!("{answer}, {talk}. Last heard from {last}.")
    }
}

pub fn heat(score: i64) -> Heat {
    match score {
        65.. => Heat::Warm,
        35..=64 => Heat::Mild,
        _ => Heat::Cold,
    }
}

/// `touches` have to be in order, the oldest first.
pub fn measure(touches: &[Touch], now: DateTime<Utc>) -> Warmth {
    let parts = Parts::at(touches, now);
    let score = parts.score();
    Warmth {
        score,
        heat: heat(score),
        before: Parts::at(touches, now - Duration::days(30)).score(),
        recent: parts.recent,
        answers: parts.answers,
        talks: parts.talks,
        quiet: parts.quiet,
        why: parts.why(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use DoingKind::*;

    fn now() -> DateTime<Utc> {
        "2026-12-30T12:00:00Z".parse().unwrap()
    }

    /// Hours ago, and what it was.
    fn world(list: &[(i64, DoingKind)]) -> Warmth {
        let touches: Vec<Touch> = list.iter().map(|&(h, kind)| Touch { at: now() - Duration::hours(h), kind }).collect();
        measure(&touches, now())
    }

    #[test]
    fn somebody_new_is_cold() {
        let w = world(&[]);
        assert_eq!((w.score, w.heat, w.quiet), (0, Heat::Cold, None));
        assert_eq!(world(&[(50, Sent), (20, Note)]).score, 0);
    }

    #[test]
    fn a_close_customer_is_warm() {
        let w = world(&[(900, Meeting), (700, Call), (300, Sent), (290, Got), (200, Meeting), (50, Sent), (30, Got), (4, Call)]);
        assert_eq!((w.score, w.recent, w.answers, w.talks), (100, 100, 100, 100));
        assert_eq!(w.why, "Answers within a day, 4 talks in 90 days. Last heard from today.");
    }

    #[test]
    fn silence_cools() {
        let quiet = |days: i64| world(&[(days * 24 + 10, Sent), (days * 24, Got)]).score;
        assert!(quiet(1) > quiet(10) && quiet(10) > quiet(30) && quiet(30) > quiet(80));
        assert_eq!(world(&[(21 * 24, Got)]).recent, 50);
        let w = world(&[(80 * 24, Call), (40 * 24, Sent), (20 * 24, Sent)]);
        assert_eq!((w.answers, w.heat), (0, Heat::Cold));
        assert!(w.before > w.score);
    }

    #[test]
    fn a_question_that_is_still_fresh_does_not_count() {
        let asked = world(&[(200, Sent), (190, Got), (20, Sent)]);
        assert_eq!(asked.answers, 100);
        let forgotten = world(&[(200, Sent), (190, Got), (100, Sent)]);
        assert_eq!(forgotten.answers, 50);
    }
}
