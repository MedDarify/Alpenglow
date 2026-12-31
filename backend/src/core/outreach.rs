//! When the steps of a sequence are due. Weekends do not count.
use chrono::{Datelike, Days, NaiveDate, Weekday};

pub fn works(day: NaiveDate) -> bool {
    !matches!(day.weekday(), Weekday::Sat | Weekday::Sun)
}

/// The day that is `n` working days after `start`. A start on a weekend counts as the Monday after it.
pub fn working_day(start: NaiveDate, n: i32) -> NaiveDate {
    let mut day = start;
    while !works(day) {
        day = day + Days::new(1);
    }
    for _ in 0..n {
        day = day + Days::new(1);
        while !works(day) {
            day = day + Days::new(1);
        }
    }
    day
}

/// Puts the name of a person into a text.
pub fn fill(text: &str, first_name: &str, account: &str) -> String {
    text.replace("{name}", first_name).replace("{company}", account)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn weekends_do_not_count() {
        let day = |s: &str| s.parse::<NaiveDate>().unwrap();
        assert_eq!(working_day(day("2026-12-30"), 0), day("2026-12-30")); // a Wednesday
        assert_eq!(working_day(day("2026-12-30"), 2), day("2027-01-01"));
        assert_eq!(working_day(day("2026-12-30"), 3), day("2027-01-04"));
        assert_eq!(working_day(day("2027-01-02"), 0), day("2027-01-04")); // a Saturday
        assert_eq!(working_day(day("2027-01-02"), 5), day("2027-01-11"));
    }

    #[test]
    fn names_are_filled_in() {
        assert_eq!(fill("Hello {name}, how is {company}?", "Ines", "Casa Verde"), "Hello Ines, how is Casa Verde?");
    }
}
