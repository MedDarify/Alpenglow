//! What to do next with a deal. These are plain rules, from the most pressing to the least, so everybody can see why.
use crate::core::kinds::{QuoteState, Stage};
use serde::Serialize;
use ts_rs::TS;

/// What the button does.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export, export_to = "types.ts")]
pub enum Act {
    Write,
    Quote,
    People,
    Date,
    Meet,
    None,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Advice {
    pub title: String,
    pub text: String,
    pub act: Act,
    /// A first draft, when the advice is to write.
    pub draft: Option<String>,
}

pub struct Facts<'a> {
    pub stage: Stage,
    /// Days until the closing date. Less than zero is late.
    pub days_left: i64,
    /// The first name of the person we talk to, and of the one who signs.
    pub contact: &'a str,
    pub signer: Option<&'a str>,
    /// Days since they said something. None is never.
    pub quiet: Option<i64>,
    pub quote: Option<QuoteFacts>,
    /// Something is in the calendar.
    pub meeting: bool,
}

#[derive(Clone, Copy)]
pub struct QuoteFacts {
    pub state: QuoteState,
    pub seen: i32,
    /// Days since it went out.
    pub out: i64,
}

fn say(act: Act, title: impl Into<String>, text: impl Into<String>, draft: Option<String>) -> Advice {
    Advice { title: title.into(), text: text.into(), act, draft }
}

pub fn next(f: &Facts) -> Advice {
    let who = f.signer.unwrap_or(f.contact);
    let sent = f.quote.filter(|q| q.state == QuoteState::Sent);
    match f.stage {
        Stage::Won => return say(Act::None, "Nothing to do here", "The deal is won. Look in again when the filters are due.", None),
        Stage::Lost => return say(Act::None, "Nothing to do here", "The deal is lost. A manager can open it again.", None),
        _ => {}
    }
    if f.quote.is_some_and(|q| q.state == QuoteState::Signed) {
        return say(
            Act::Quote,
            "Sign it too",
            format!("{who} has signed the quote. It is waiting for your name, then the deal is won."),
            None,
        );
    }
    if f.days_left < 0 {
        return say(
            Act::Date,
            "Pick a new closing date",
            format!("The date passed {} ago, so the forecast counts on something that did not happen.", days(-f.days_left)),
            None,
        );
    }
    if let Some(q) = sent.filter(|q| q.out >= 3) {
        let (text, draft) = if q.seen == 0 {
            (
                format!("The quote went out {} ago and nobody has opened it.", days(q.out)),
                format!(
                    "Hello {who},\n\nI sent you our quote last week. Did it reach you? I am glad to go through it with you, it takes ten minutes.\n"
                ),
            )
        } else {
            (
                format!("{who} opened the quote {} but has not signed. Something is unclear.", times(q.seen)),
                format!(
                    "Hello {who},\n\nyou have had some time with our quote. Which part should we talk about? If something has to change, tell me and I will send a new version today.\n"
                ),
            )
        };
        return say(Act::Write, format!("Ask {who} about the quote"), text, Some(draft));
    }
    if f.signer.is_none() && f.stage >= Stage::Proposal {
        return say(Act::People, "Find out who signs", format!("You talk to {}, but nobody on this deal can sign yet.", f.contact), None);
    }
    if f.quiet.is_none_or(|d| d >= 14) {
        let since = f.quiet.map_or("We have never heard from them.".into(), |d| format!("No word for {}.", days(d)));
        let draft = format!(
            "Hello {},\n\nit has been a while. Is the project still on for this season? If the timing changed, that is fine, then I plan it for later.\n",
            f.contact
        );
        return say(Act::Write, format!("Write to {}", f.contact), format!("{since} Deals go cold in silence."), Some(draft));
    }
    if f.quote.is_none() && f.stage >= Stage::Qualified {
        return say(Act::Quote, "Make a quote", "They know what they need. A price in writing gives them something to decide on.", None);
    }
    if f.quote.is_some_and(|q| q.state == QuoteState::Draft) {
        return say(
            Act::Quote,
            "Send the quote",
            format!("The quote is ready but still here. {who} cannot sign what has not arrived."),
            None,
        );
    }
    if !f.meeting {
        return say(Act::Meet, format!("Plan a talk with {}", f.contact), "Nothing is in the calendar for this deal.", None);
    }
    say(Act::None, "All is on its way", "You heard from them lately and the next talk is planned.", None)
}

fn days(n: i64) -> String {
    if n == 1 { "one day".into() } else { format!("{n} days") }
}

fn times(n: i32) -> String {
    match n {
        1 => "once".into(),
        2 => "twice".into(),
        n => format!("{n} times"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const CALM: Facts =
        Facts { stage: Stage::Proposal, days_left: 20, contact: "Ines", signer: Some("Paul"), quiet: Some(2), quote: None, meeting: true };

    fn act(f: Facts) -> Act {
        next(&f).act
    }

    #[test]
    fn the_most_pressing_comes_first() {
        let quote = |state, seen, out| Some(QuoteFacts { state, seen, out });
        assert_eq!(act(Facts { quote: quote(QuoteState::Signed, 2, 9), days_left: -4, ..CALM }), Act::Quote);
        assert_eq!(act(Facts { quote: quote(QuoteState::Sent, 2, 9), days_left: -4, ..CALM }), Act::Date);
        let asked = next(&Facts { quote: quote(QuoteState::Sent, 4, 5), ..CALM });
        assert_eq!(
            (asked.act, asked.text.as_str()),
            (Act::Write, "Paul opened the quote 4 times but has not signed. Something is unclear.")
        );
        assert!(asked.draft.unwrap().starts_with("Hello Paul,"));
        assert_eq!(act(Facts { signer: None, ..CALM }), Act::People);
        assert_eq!(act(Facts { quiet: Some(30), ..CALM }), Act::Write);
        assert_eq!(act(CALM), Act::Quote);
        assert_eq!(act(Facts { quote: quote(QuoteState::Sent, 0, 1), meeting: false, ..CALM }), Act::Meet);
        assert_eq!(act(Facts { quote: quote(QuoteState::Sent, 0, 1), ..CALM }), Act::None);
    }

    #[test]
    fn a_closed_deal_needs_nothing() {
        assert_eq!(act(Facts { stage: Stage::Won, days_left: -90, ..CALM }), Act::None);
    }
}
