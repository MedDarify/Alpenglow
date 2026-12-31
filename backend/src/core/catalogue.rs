//! What Saltmere sells.
use serde::Serialize;
use ts_rs::TS;

#[derive(Clone, Copy, Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Product {
    pub name: &'static str,
    pub detail: &'static str,
    pub cents: i64,
}

const fn p(name: &'static str, detail: &'static str, euros: i64) -> Product {
    Product { name, detail, cents: euros * 100 }
}

pub const PRODUCTS: &[Product] = &[
    p("Wall station", "Cold and still, fills a bottle in 6 seconds", 1_290),
    p("Floor station", "Cold, still and sparkling, for up to 200 people", 2_480),
    p("Bar tower", "Three taps for kitchens and bars", 3_150),
    p("Under-counter chiller", "Feeds up to three taps", 980),
    p("Filter plan", "New filters and a visit twice a year, per station", 340),
    p("Fitting", "Water line, drain and first test, per station", 260),
    p("Water test", "Laboratory report before and after", 450),
    p("Steel bottles, 100", "With your name on them", 890),
];
