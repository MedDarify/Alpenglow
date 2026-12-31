//! All numbers about selling, counted from the deals: the quarter, the year, the forecast and the people.
use crate::core::kinds::{Source, Stage};
use crate::core::money::share_bp;
use crate::core::quarter::Quarter;
use chrono::{Datelike, Duration, Months, NaiveDate};
use serde::Serialize;
use std::collections::HashSet;
use ts_rs::TS;
use uuid::Uuid;

pub struct Sale {
    pub owner: Uuid,
    pub source: Source,
    pub stage: Stage,
    pub reached: i32,
    pub cents: i64,
    pub made_on: NaiveDate,
    pub closes_on: NaiveDate,
    pub closed_on: Option<NaiveDate>,
}

impl Sale {
    fn won_in(&self, from: NaiveDate, to: NaiveDate) -> bool {
        self.stage == Stage::Won && self.closed_in(from, to)
    }
    fn closed_in(&self, from: NaiveDate, to: NaiveDate) -> bool {
        self.closed_on.is_some_and(|d| from <= d && d <= to)
    }
    fn open_on(&self, day: NaiveDate) -> bool {
        self.made_on <= day && self.closed_on.is_none_or(|d| d > day)
    }
}

pub struct Seller {
    pub id: Uuid,
    pub quota: i64,
    pub promise: Option<i64>,
}

pub struct Input<'a> {
    pub quarter: Quarter,
    pub year_starts: u32,
    pub today: NaiveDate,
    pub sellers: &'a [Seller],
    pub sales: &'a [Sale],
    /// Which customer we heard from on which day.
    pub heard: &'a [(Uuid, NaiveDate)],
}

/// A number, what it was 30 days ago, and its way there in twelve weekly steps.
#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Stat {
    pub value: i64,
    pub before: i64,
    pub run: Vec<i64>,
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Day {
    pub day: NaiveDate,
    /// Won since the quarter began.
    pub won: i64,
    /// The same day of the quarter before.
    pub before: i64,
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Month {
    pub starts: NaiveDate,
    pub won: i64,
    pub deals: i64,
    pub goal: i64,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct StageRow {
    pub stage: Stage,
    /// Deals that are here now, and what they are worth.
    pub open: i64,
    pub cents: i64,
    /// Deals of the last twelve months that came this far, and how many of those went on, in hundredths of a percent.
    pub came: i64,
    pub onward: i64,
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct SourceRow {
    pub source: Source,
    pub won: i64,
    pub lost: i64,
    pub cents: i64,
    pub rate: i64,
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct SellerRow {
    pub id: Uuid,
    pub quota: i64,
    pub won: i64,
    pub deals: i64,
    pub lost: i64,
    /// Won out of won and lost, in hundredths of a percent.
    pub rate: i64,
    /// Open deals that should close in this quarter: nearly agreed, and possible.
    pub commit: i64,
    pub best: i64,
    /// What this person says the quarter will bring. None when they said nothing yet.
    pub promise: Option<i64>,
}

/// The end of one week of the quarter. Weeks to come count the deals that should close by then.
#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Week {
    pub ends: NaiveDate,
    pub won: i64,
    pub commit: i64,
    pub best: i64,
    pub past: bool,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Figures {
    pub quota: i64,
    pub won: i64,
    pub won_deals: i64,
    /// The quarter before, up to the same day.
    pub won_before: i64,
    pub days_left: i64,
    pub days: Vec<Day>,
    pub open: Stat,
    pub open_deals: i64,
    /// In hundredths of a percent, over the last 90 days.
    pub win_rate: Stat,
    /// Days from the first talk to the signature.
    pub cycle: Stat,
    pub size: Stat,
    /// Customers we heard from in the last 30 days.
    pub active: Stat,
    pub months: Vec<Month>,
    pub stages: Vec<StageRow>,
    /// Deals that began in the last twelve months and are won. The end of the way through the stages.
    pub landed: i64,
    pub sources: Vec<SourceRow>,
    pub sellers: Vec<SellerRow>,
    pub commit: i64,
    pub best: i64,
    /// Won, and the open deals of this quarter times their chance.
    pub expected: i64,
    pub weeks: Vec<Week>,
}

fn stat(day: NaiveDate, of: impl Fn(NaiveDate) -> i64) -> Stat {
    Stat { value: of(day), before: of(day - Duration::days(30)), run: (0..12).rev().map(|w| of(day - Duration::weeks(w))).collect() }
}

fn mean(all: impl Iterator<Item = i64>) -> i64 {
    let (sum, n) = all.fold((0, 0), |(sum, n), v| (sum + v, n + 1));
    if n == 0 { 0 } else { (sum + n / 2) / n }
}

pub fn build(i: &Input) -> Figures {
    let q = i.quarter;
    // For a quarter that is over, the last day of it is the day we look from.
    let day = i.today.clamp(q.starts, q.ends());
    let last = q.before(i.year_starts);
    let won = |from: NaiveDate, to: NaiveDate| i.sales.iter().filter(move |s| s.won_in(from, to));
    let cents = |from: NaiveDate, to: NaiveDate| won(from, to).map(|s| s.cents).sum::<i64>();
    let closed = |from: NaiveDate, to: NaiveDate| i.sales.iter().filter(move |s| s.closed_in(from, to));
    let quota: i64 = i.sellers.iter().map(|s| s.quota).sum();
    let ninety = |d: NaiveDate| d - Duration::days(89);
    let over = day < i.today;

    // Open deals of the quarter. What is late should still close, so it counts from today on.
    let due = |s: &&Sale| !over && s.stage.open() && s.closes_on <= q.ends();
    let of_stage = |stage: Stage, until: NaiveDate, who: Option<Uuid>| -> i64 {
        let mine = |s: &&Sale| who.is_none_or(|w| s.owner == w);
        i.sales.iter().filter(due).filter(mine).filter(|s| s.stage == stage && s.closes_on.max(day) <= until).map(|s| s.cents).sum()
    };

    let year = day - Months::new(12);
    let recent: Vec<&Sale> = i.sales.iter().filter(|s| s.made_on > year && s.made_on <= day).collect();
    let came = |step: i32| recent.iter().filter(|s| s.reached >= step).count() as i64;
    // A deal that is still open where it is has not failed yet, so it does not count against going on.
    let decided = |step: i32| recent.iter().filter(|s| s.reached > step || (s.reached == step && !s.stage.open())).count() as i64;

    let this_month = day.with_day(1).expect("every month has a first day");
    let seen = |d: NaiveDate| {
        let from = d - Duration::days(29);
        i.heard.iter().filter(|(_, on)| from <= *on && *on <= d).map(|(who, _)| who).collect::<HashSet<_>>().len() as i64
    };

    let mut sellers: Vec<SellerRow> = i
        .sellers
        .iter()
        .map(|p| {
            let mine: Vec<&Sale> = closed(q.starts, day).filter(|s| s.owner == p.id).collect();
            let deals = mine.iter().filter(|s| s.stage == Stage::Won).count() as i64;
            SellerRow {
                id: p.id,
                quota: p.quota,
                won: mine.iter().filter(|s| s.stage == Stage::Won).map(|s| s.cents).sum(),
                deals,
                lost: mine.len() as i64 - deals,
                rate: share_bp(deals, mine.len() as i64),
                commit: of_stage(Stage::Terms, q.ends(), Some(p.id)),
                best: of_stage(Stage::Proposal, q.ends(), Some(p.id)),
                promise: p.promise,
            }
        })
        .collect();
    sellers.sort_by_key(|p| std::cmp::Reverse(p.won));

    Figures {
        quota,
        won: cents(q.starts, day),
        won_deals: won(q.starts, day).count() as i64,
        won_before: cents(last.starts, last.starts + (day - q.starts)),
        days_left: if over { 0 } else { (q.ends() - day).num_days() },
        days: q
            .starts
            .iter_days()
            .take_while(|&d| d <= day)
            .map(|d| Day { day: d, won: cents(q.starts, d), before: cents(last.starts, last.starts + (d - q.starts)) })
            .collect(),
        open: stat(day, |d| i.sales.iter().filter(|s| s.open_on(d)).map(|s| s.cents).sum()),
        open_deals: i.sales.iter().filter(|s| s.open_on(day)).count() as i64,
        win_rate: stat(day, |d| share_bp(won(ninety(d), d).count() as i64, closed(ninety(d), d).count() as i64)),
        cycle: stat(day, |d| mean(won(ninety(d), d).filter_map(|s| Some((s.closed_on? - s.made_on).num_days())))),
        size: stat(day, |d| mean(won(ninety(d), d).map(|s| s.cents))),
        active: stat(day, seen),
        months: (0..12)
            .rev()
            .map(|n| {
                let starts = this_month - Months::new(n);
                let ends = (starts + Months::new(1) - Duration::days(1)).min(day);
                Month { starts, won: cents(starts, ends), deals: won(starts, ends).count() as i64, goal: quota / 3 }
            })
            .collect(),
        landed: came(Stage::Won.step()),
        stages: Stage::OPEN
            .iter()
            .map(|&stage| {
                let here = || i.sales.iter().filter(|s| s.stage == stage);
                StageRow {
                    stage,
                    open: here().count() as i64,
                    cents: here().map(|s| s.cents).sum(),
                    came: came(stage.step()),
                    onward: share_bp(came(stage.step() + 1), decided(stage.step())),
                }
            })
            .collect(),
        sources: {
            let mut all: Vec<SourceRow> = Source::ALL
                .iter()
                .map(|&source| {
                    let here: Vec<&Sale> = closed(year, day).filter(|s| s.source == source).collect();
                    let won = here.iter().filter(|s| s.stage == Stage::Won).count() as i64;
                    SourceRow {
                        source,
                        won,
                        lost: here.len() as i64 - won,
                        cents: here.iter().filter(|s| s.stage == Stage::Won).map(|s| s.cents).sum(),
                        rate: share_bp(won, here.len() as i64),
                    }
                })
                .collect();
            all.sort_by_key(|s| std::cmp::Reverse(s.rate));
            all
        },
        commit: of_stage(Stage::Terms, q.ends(), None),
        best: of_stage(Stage::Proposal, q.ends(), None),
        expected: cents(q.starts, day) + i.sales.iter().filter(due).map(|s| s.stage.weighted(s.cents)).sum::<i64>(),
        weeks: q
            .starts
            .iter_weeks()
            .take_while(|&d| d <= q.ends())
            .map(|starts| {
                let ends = (starts + Duration::days(6)).min(q.ends());
                let past = ends < day;
                let until = |stage| if past { 0 } else { of_stage(stage, ends, None) };
                Week { ends, won: cents(q.starts, ends.min(day)), commit: until(Stage::Terms), best: until(Stage::Proposal), past }
            })
            .collect(),
        sellers,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn day(s: &str) -> NaiveDate {
        s.parse().unwrap()
    }
    const A: Uuid = Uuid::from_u128(1);
    const B: Uuid = Uuid::from_u128(2);

    fn sale(owner: Uuid, stage: Stage, euros: i64, made: &str, closes: &str) -> Sale {
        let closes_on = day(closes);
        let closed_on = (!stage.open()).then_some(closes_on);
        Sale { owner, source: Source::Fair, stage, reached: stage.step(), cents: euros * 100, made_on: day(made), closes_on, closed_on }
    }

    fn world() -> Vec<Sale> {
        vec![
            sale(A, Stage::Won, 100, "2026-10-01", "2026-10-21"),
            sale(A, Stage::Won, 300, "2026-10-10", "2026-11-09"),
            sale(B, Stage::Lost, 900, "2026-10-10", "2026-11-20"),
            sale(B, Stage::Won, 50, "2026-06-10", "2026-07-20"), // the quarter before
            sale(B, Stage::Terms, 200, "2026-11-01", "2026-12-20"),
            sale(A, Stage::Proposal, 400, "2026-11-01", "2026-11-10"), // late
            sale(A, Stage::Terms, 700, "2026-11-01", "2027-02-10"),    // the next quarter
        ]
    }

    fn figures(today: &str, sales: &[Sale]) -> Figures {
        let sellers = [Seller { id: A, quota: 60_000, promise: Some(1) }, Seller { id: B, quota: 30_000, promise: None }];
        let heard = [(A, day("2026-11-30")), (A, day("2026-11-29")), (B, day("2026-10-20"))];
        let quarter = Quarter::of(day("2026-11-30"), 1);
        build(&Input { quarter, year_starts: 1, today: day(today), sellers: &sellers, sales, heard: &heard })
    }

    #[test]
    fn the_quarter() {
        let f = figures("2026-11-30", &world());
        assert_eq!((f.won, f.won_deals, f.quota, f.days_left), (40_000, 2, 90_000, 31));
        assert_eq!((f.won_before, f.days.len(), f.days.last().unwrap().won), (5_000, 61, 40_000));
        assert_eq!((f.commit, f.best), (20_000, 40_000)); // the late one counts, the one of next quarter does not
        assert_eq!(f.expected, 40_000 + 16_000 + 20_000);
        assert_eq!((f.win_rate.value, f.cycle.value, f.size.value), (6_667, 25, 20_000));
        assert_eq!((f.active.value, f.active.before), (1, 1));
        assert_eq!((f.open.value, f.open_deals), (130_000, 3));
    }

    #[test]
    fn parts_add_up() {
        let f = figures("2026-11-30", &world());
        assert_eq!(f.sellers.iter().map(|s| s.won).sum::<i64>(), f.won);
        assert_eq!(f.sellers.iter().map(|s| s.commit).sum::<i64>(), f.commit);
        assert_eq!(f.stages.iter().map(|s| s.cents).sum::<i64>(), f.open.value);
        assert_eq!((f.sellers[0].id, f.sellers[0].rate, f.sellers[1].lost), (A, 10_000, 1));
        assert_eq!(f.months.len(), 12);
        assert_eq!(f.months.iter().map(|m| m.won).sum::<i64>(), 45_000);
    }

    #[test]
    fn weeks_to_come_count_what_should_close() {
        let f = figures("2026-11-30", &world());
        let (first, last) = (&f.weeks[0], f.weeks.last().unwrap());
        assert!(first.past && !last.past);
        assert_eq!((first.won, first.commit), (0, 0));
        assert_eq!((last.won, last.commit, last.best, last.ends), (40_000, 20_000, 40_000, day("2026-12-31")));
        assert_eq!(f.weeks.iter().find(|w| !w.past).unwrap().best, 40_000);
    }

    #[test]
    fn a_quarter_that_is_over_has_no_forecast() {
        let f = figures("2027-03-01", &world());
        assert_eq!((f.days_left, f.commit, f.best, f.won, f.expected), (0, 0, 0, 40_000, 40_000));
        assert_eq!(f.days.len(), 92);
    }

    #[test]
    fn going_on_counts_only_deals_that_are_decided() {
        let f = figures("2026-11-30", &world());
        // Seven came as leads. The lost one went no further.
        assert_eq!((f.stages[0].came, f.stages[0].onward), (7, 8_571));
        // At the terms two are still open, and all that are decided were won.
        assert_eq!((f.stages[3].came, f.stages[3].onward), (5, 10_000));
        assert_eq!(f.landed, 3);
    }
}
