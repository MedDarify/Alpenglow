//! Money is always whole cents of a euro.

/// 1848000 becomes "€18,480" and 11950 becomes "€119.50".
pub fn eur(cents: i64) -> String {
    let abs = cents.unsigned_abs();
    let whole = group(abs / 100);
    let sign = if cents < 0 { "-" } else { "" };
    match abs % 100 {
        0 => format!("{sign}€{whole}"),
        rest => format!("{sign}€{whole}.{rest:02}"),
    }
}

fn group(n: u64) -> String {
    let s = n.to_string();
    let mut out = String::new();
    for (i, c) in s.chars().enumerate() {
        if i > 0 && (s.len() - i).is_multiple_of(3) {
            out.push(',');
        }
        out.push(c);
    }
    out
}

/// `part` of `whole` in hundredths of a percent. Nothing of nothing is nothing.
pub fn share_bp(part: i64, whole: i64) -> i64 {
    if whole <= 0 { 0 } else { (part * 10_000 + whole / 2) / whole }
}

/// 1050 becomes "10.5%", 1000 becomes "10%".
pub fn percent(bp: i64) -> String {
    match bp % 100 {
        0 => format!("{}%", bp / 100),
        rest if rest % 10 == 0 => format!("{}.{}%", bp / 100, rest / 10),
        rest => format!("{}.{rest:02}%", bp / 100),
    }
}

/// What the lines of a quote come to before the discount.
pub fn sum(lines: impl IntoIterator<Item = (i32, i64)>) -> i64 {
    lines.into_iter().map(|(qty, unit)| i64::from(qty) * unit).sum()
}

pub fn discount(sum: i64, discount_bp: i32) -> i64 {
    (sum * i64::from(discount_bp) + 5_000) / 10_000
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writes_money() {
        assert_eq!(eur(1_848_000), "€18,480");
        assert_eq!(eur(11_950), "€119.50");
        assert_eq!(eur(-5), "-€0.05");
        assert_eq!(eur(12_345_678_900), "€123,456,789");
    }

    #[test]
    fn shares() {
        assert_eq!((share_bp(1, 3), share_bp(5, 0)), (3_333, 0));
        assert_eq!((percent(1_000), percent(1_050), percent(3_333)), ("10%".into(), "10.5%".into(), "33.33%".into()));
    }

    #[test]
    fn a_quote_is_its_lines_less_the_discount() {
        let all = sum([(3, 8_900), (1, 65_000)]);
        assert_eq!((all, all - discount(all, 1_000)), (91_700, 82_530));
        assert_eq!(discount(333, 1_500), 50); // 49.95 cents off is 50
    }
}
