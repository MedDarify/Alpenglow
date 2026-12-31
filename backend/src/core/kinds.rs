//! The fixed lists of words. The same words are in the database, in the API and in the front end.
use sea_orm::entity::prelude::*;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

macro_rules! words {
    ($(#[$doc:meta])* $name:ident { $($(#[$inner:meta])* $variant:ident = $word:literal, $label:literal;)+ }) => {
        $(#[$doc])*
        #[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, EnumIter, DeriveActiveEnum, Serialize, Deserialize, TS)]
        #[sea_orm(rs_type = "String", db_type = "Text")]
        #[serde(rename_all = "lowercase")]
        #[ts(export, export_to = "types.ts")]
        pub enum $name { $($(#[$inner])* #[sea_orm(string_value = $word)] $variant,)+ }
        #[allow(dead_code)]
        impl $name {
            pub const ALL: &[Self] = &[$(Self::$variant),+];
            /// How a person reads it.
            pub fn label(self) -> &'static str {
                match self { $(Self::$variant => $label,)+ }
            }
        }
    };
}

words! {
    /// A manager sees and changes everything. A rep changes only what is theirs.
    Role { Manager = "manager", "Manager"; Rep = "rep", "Sales rep"; }
}
words! {
    /// What a customer does.
    Trade {
        Hotel = "hotel", "Hotel";
        School = "school", "School";
        Office = "office", "Office";
        Brewery = "brewery", "Brewery";
        Clinic = "clinic", "Clinic";
    }
}
words! {
    Source {
        Website = "website", "Website";
        Referral = "referral", "A customer told them";
        Fair = "fair", "Trade fair";
        Partner = "partner", "Partner";
        Cold = "cold", "We wrote first";
    }
}
words! {
    /// What a person does in a deal.
    Part {
        Signer = "signer", "Signs";
        Champion = "champion", "Champion";
        Reviewer = "reviewer", "Checks";
        User = "user", "Will use it";
    }
}
words! {
    DoingKind {
        Call = "call", "Call";
        Meeting = "meeting", "Meeting";
        Note = "note", "Note";
        Sent = "sent", "We wrote";
        Got = "got", "They wrote";
        Move = "move", "Moved";
        Quote = "quote", "Quote";
        Won = "won", "Won";
        Lost = "lost", "Lost";
    }
}
words! {
    EventKind {
        Call = "call", "Call";
        Video = "video", "Video call";
        Visit = "visit", "Visit";
        Team = "team", "Team";
        Focus = "focus", "Quiet work";
    }
}
words! {
    QuoteState {
        Draft = "draft", "Draft";
        Waiting = "waiting", "Waits for a manager";
        Sent = "sent", "Sent";
        /// The customer has signed, we have not.
        Signed = "signed", "Signed by the customer";
        Done = "done", "Signed by both";
        /// A newer version took its place.
        Old = "old", "Replaced";
    }
}
words! {
    Flow { Active = "active", "Active"; Paused = "paused", "Paused"; }
}
words! {
    StepKind { Email = "email", "Email"; Call = "call", "Call"; Task = "task", "Task"; }
}
words! {
    /// Where a person is in a sequence.
    Way {
        Running = "running", "Running";
        Answered = "answered", "Answered";
        Booked = "booked", "Meeting booked";
        Left = "left", "Taken out";
        Finished = "finished", "No answer";
    }
}
words! {
    /// Where a deal is. The first four are open.
    Stage {
        Lead = "lead", "Lead";
        Qualified = "qualified", "Qualified";
        Proposal = "proposal", "Proposal";
        Terms = "terms", "Negotiation";
        Won = "won", "Won";
        Lost = "lost", "Lost";
    }
}

impl Stage {
    pub const OPEN: [Self; 4] = [Self::Lead, Self::Qualified, Self::Proposal, Self::Terms];

    pub fn open(self) -> bool {
        !matches!(self, Self::Won | Self::Lost)
    }

    /// How many of a hundred deals at this stage we expect to win.
    pub fn chance(self) -> i64 {
        match self {
            Self::Lead => 10,
            Self::Qualified => 30,
            Self::Proposal => 50,
            Self::Terms => 80,
            Self::Won => 100,
            Self::Lost => 0,
        }
    }

    /// The part of the value that the forecast counts on.
    pub fn weighted(self, cents: i64) -> i64 {
        (cents * self.chance() + 50) / 100
    }

    /// How far this is on the way: 0 is a lead, 4 is won. A lost deal keeps what it had.
    pub fn step(self) -> i32 {
        match self {
            Self::Lead | Self::Lost => 0,
            Self::Qualified => 1,
            Self::Proposal => 2,
            Self::Terms => 3,
            Self::Won => 4,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_forecast_counts_a_part_of_an_open_deal() {
        assert_eq!(Stage::Terms.weighted(10_001), 8_001);
        assert_eq!(Stage::Won.weighted(10_001), 10_001);
        assert_eq!(Stage::Lost.weighted(10_001), 0);
    }

    #[test]
    fn chances_and_steps_grow_with_the_stage() {
        assert!(Stage::OPEN.windows(2).all(|w| w[0].chance() < w[1].chance() && w[0].step() < w[1].step()));
        assert!(Stage::OPEN.iter().all(|s| s.open()) && !Stage::Won.open() && !Stage::Lost.open());
    }
}
