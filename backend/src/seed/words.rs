//! The words of the sample company. All names of people and companies are made up.
use crate::core::kinds::{Source, Stage, StepKind, Trade};
use Stage::{Lead, Proposal, Qualified, Terms};
use StepKind::{Call, Email, Task};
use Trade::{Brewery, Clinic, Hotel, Office, School};

pub struct Town {
    pub name: &'static str,
    pub country: &'static str,
    pub zone: &'static str,
    pub phone: &'static str,
    pub first: &'static [&'static str],
    pub last: &'static [&'static str],
}

macro_rules! towns {
    ($($country:literal $zone:literal $phone:literal [$($town:literal),+] $first:expr, $last:expr;)+) => {
        pub const TOWNS: &[Town] = &[$($(Town { name: $town, country: $country, zone: $zone, phone: $phone, first: &$first, last: &$last }),+),+];
    };
}
towns! {
    "Portugal" "Europe/Lisbon" "+351 21" ["Lisbon", "Porto"] ["Marta", "Duarte", "Joana", "Tiago", "Leonor"], ["Pinto", "Matos", "Rocha", "Sequeira", "Vaz"];
    "Belgium" "Europe/Brussels" "+32 9" ["Ghent", "Antwerp"] ["Wout", "Fien", "Jeroen", "Hanne", "Maarten"], ["Claes", "Maes", "Wouters", "Peeters", "Goossens"];
    "Netherlands" "Europe/Amsterdam" "+31 30" ["Utrecht", "Rotterdam"] ["Femke", "Daan", "Roos", "Thijs", "Marijke"], ["Bakker", "de Wit", "Kuipers", "Smit", "Hoekstra"];
    "Denmark" "Europe/Copenhagen" "+45 86" ["Aarhus"] ["Freja", "Anders", "Signe", "Rasmus", "Karen"], ["Holm", "Lund", "Bech", "Dahl", "Krogh"];
    "Sweden" "Europe/Stockholm" "+46 40" ["Malmö"] ["Astrid", "Gustav", "Saga", "Nils", "Lovisa"], ["Ekberg", "Sandell", "Wikström", "Hedlund", "Berg"];
    "Germany" "Europe/Berlin" "+49 341" ["Leipzig"] ["Katrin", "Felix", "Greta", "Matthias", "Lena"], ["Vogel", "Reuter", "Lindner", "Hartmann", "Seidel"];
    "France" "Europe/Paris" "+33 4" ["Lyon", "Nantes"] ["Élise", "Antoine", "Margaux", "Hugo", "Nadège"], ["Garnier", "Besson", "Lacroix", "Marchand", "Vidal"];
    "Ireland" "Europe/Dublin" "+353 91" ["Galway", "Cork"] ["Niamh", "Cian", "Orla", "Fergal", "Sinead"], ["Walsh", "Doyle", "Keane", "Nolan", "Lynch"];
    "Italy" "Europe/Rome" "+39 011" ["Turin"] ["Chiara", "Davide", "Elena", "Marco", "Silvia"], ["Ferrero", "Gallo", "Marchetti", "Barale", "Conti"];
    "Spain" "Europe/Madrid" "+34 96" ["Valencia"] ["Lucía", "Andrés", "Carmen", "Pablo", "Elisa"], ["Navarro", "Ortega", "Soler", "Vidal", "Crespo"];
    "Morocco" "Africa/Casablanca" "+212 537" ["Rabat"] ["Yasmine", "Omar", "Hajar", "Reda", "Imane"], ["Bennani", "Tazi", "Alaoui", "Chraibi", "Berrada"];
    "Finland" "Europe/Helsinki" "+358 9" ["Helsinki"] ["Aino", "Mikko", "Helmi", "Juhani", "Sanni"], ["Virtanen", "Laine", "Salo", "Koski", "Rinne"];
    "Greece" "Europe/Athens" "+30 21" ["Athens"] ["Eleni", "Nikos", "Danae", "Petros", "Ioanna"], ["Vlachos", "Kosta", "Markou", "Lekkas", "Sideris"];
    "Iceland" "Atlantic/Reykjavik" "+354 55" ["Reykjavik"] ["Birna", "Arnar", "Sunna", "Kári", "Lilja"], ["Jónsdóttir", "Pálsson", "Björnsson", "Ólafsdóttir", "Einarsson"];
}

/// Name, what they do, where, and how many people are there each day.
pub const ACCOUNTS: &[(&str, Trade, &str, i32)] = &[
    ("Casa Verde", Hotel, "Lisbon", 640),
    ("Linden School", School, "Leipzig", 1_150),
    ("Brouwerij Kraan", Brewery, "Ghent", 210),
    ("Clínica Aurora", Clinic, "Lisbon", 480),
    ("Northline Energy", Office, "Aarhus", 1_320),
    ("Hotel Noorderlicht", Hotel, "Utrecht", 390),
    ("Papaya Software", Office, "Lisbon", 260),
    ("Kessler Architects", Office, "Leipzig", 85),
    ("The Tidewater", Hotel, "Galway", 310),
    ("Lycée Perrault", School, "Lyon", 1_600),
    ("Dar Zitoun", Hotel, "Rabat", 280),
    ("Three Herons Brewery", Brewery, "Cork", 340),
    ("Öresund Academy", School, "Malmö", 900),
    ("Mistral Logistics", Office, "Lyon", 720),
    ("Zorghuis De Linde", Clinic, "Utrecht", 350),
    ("Hotel Marisol", Hotel, "Valencia", 520),
    ("Grand Kasteel", Hotel, "Ghent", 450),
    ("Fjordhus", Hotel, "Aarhus", 260),
    ("Albergo Stella", Hotel, "Turin", 190),
    ("Hotel Vouga", Hotel, "Porto", 330),
    ("Kivikko Lodge", Hotel, "Helsinki", 140),
    ("Hôtel des Quais", Hotel, "Nantes", 410),
    ("Nordlys Hotel", Hotel, "Reykjavik", 300),
    ("The Copper Kettle Inn", Hotel, "Cork", 120),
    ("Escola do Mar", School, "Lisbon", 780),
    ("Harbour Primary", School, "Cork", 420),
    ("De Regenboog", School, "Rotterdam", 560),
    ("Colegio Mirador", School, "Valencia", 1_040),
    ("Sint-Jozef College", School, "Antwerp", 1_380),
    ("Nørre Skole", School, "Aarhus", 690),
    ("Athina Music School", School, "Athens", 310),
    ("Scuola Galileo", School, "Turin", 870),
    ("Brightwell Studios", Office, "Utrecht", 130),
    ("Ferro & Costa", Office, "Porto", 240),
    ("Kantoor Zuid", Office, "Rotterdam", 610),
    ("Lumen Legal", Office, "Ghent", 175),
    ("Atelier Nord", Office, "Malmö", 95),
    ("Havenbedrijf Oost", Office, "Antwerp", 830),
    ("Tern Insurance", Office, "Galway", 540),
    ("Blue Door Coworking", Office, "Valencia", 380),
    ("Suomi Print", Office, "Helsinki", 220),
    ("Atlas Engineering", Office, "Rabat", 460),
    ("Cervejaria Duna", Brewery, "Porto", 260),
    ("Birrificio Volpe", Brewery, "Turin", 150),
    ("Hopfenhof", Brewery, "Leipzig", 480),
    ("Kettle & Crane", Brewery, "Galway", 190),
    ("Ægir Bryghus", Brewery, "Aarhus", 230),
    ("Cerveza Luna", Brewery, "Valencia", 170),
    ("Brasserie Trois Ponts", Brewery, "Lyon", 360),
    ("Praxis am Park", Clinic, "Leipzig", 160),
    ("Clinique Belle-Rive", Clinic, "Nantes", 590),
    ("Kustkliniek", Clinic, "Antwerp", 740),
    ("Klinikken ved Havnen", Clinic, "Aarhus", 270),
    ("Centro Salute Po", Clinic, "Turin", 430),
    ("Kentro Elia", Clinic, "Athens", 200),
    ("Södra Vårdcentral", Clinic, "Malmö", 380),
];

pub fn jobs(trade: Trade) -> &'static [&'static str] {
    match trade {
        Hotel => &["General manager", "Head of operations", "Owner"],
        School => &["Head teacher", "Building manager", "Bursar"],
        Office => &["Office manager", "Head of facilities", "Finance director"],
        Brewery => &["Owner", "Head brewer", "Taproom manager"],
        Clinic => &["Practice manager", "Head nurse", "Head of operations"],
    }
}

pub fn projects(trade: Trade) -> &'static [&'static str] {
    match trade {
        Hotel => &["Rooms, floors 1 to 4", "Pool and terrace", "Breakfast room", "Staff kitchen", "Lobby", "Spa"],
        School => &["Canteen", "Sports hall", "New building", "Corridors", "Science wing", "Staff rooms"],
        Office => &["Kitchens on all floors", "Ground floor", "Meeting rooms", "Second office", "Canteen", "Gym"],
        Brewery => &["Taproom", "Beer garden", "Bottling hall", "Shop", "Tour kitchen"],
        Clinic => &["Waiting rooms", "Wards", "Staff rooms", "Reception", "Day clinic"],
    }
}

pub const TAGS: &[&str] = &[
    "Decides",
    "Met at the fair",
    "Speaks French",
    "New building",
    "Green label",
    "Wants detail",
    "Two sites",
    "Knows us well",
    "Prefers calls",
    "Public money",
];

pub const LOST: &[&str] = &[
    "Too expensive",
    "Chose another supplier",
    "No budget this year",
    "The building work was moved",
    "Stopped answering",
    "Keeps the old bottles",
];

pub const SOURCES: &[Source] = &[
    Source::Referral,
    Source::Referral,
    Source::Website,
    Source::Website,
    Source::Website,
    Source::Fair,
    Source::Fair,
    Source::Partner,
    Source::Cold,
];

pub const CALLS: &[&str] = &[
    "Went through the numbers. Two floors first, the rest after summer.",
    "Asked about noise at night. Sent them the test report.",
    "They want one bill per building.",
    "Short call. Still waiting for the plan of the water lines.",
    "Good talk. The board likes that bottles go away.",
    "They compared us with a rental. We are cheaper from the second year on.",
    "Wants to see a station in use before they decide.",
];
pub const MEETINGS: &[&str] = &[
    "Walked through the building. Water line is close to every spot.",
    "Showed the floor station. Everybody filled a bottle.",
    "Met the finance side. They asked for the price over five years.",
    "Measured the kitchen. The chiller fits under the counter.",
    "Tasted the water before and after the filter. That was the moment.",
];
pub const NOTES: &[&str] = &[
    "The holidays are a good time for the fitting, the building is empty then.",
    "They pay by quarter. Ask for the order number early.",
    "The old supplier's contract ends in two months.",
    "Send photos, not data sheets.",
    "Needs the green label for a subsidy.",
];
pub const SENT: &[&str] = &[
    "Photos from other places like yours",
    "Water test: what we measure",
    "Two dates for a visit",
    "Prices for 5 and for 12 stations",
    "How the filter plan works",
    "Notes from our call",
];
pub const GOT: &[&str] = &[
    "Re: Two dates for a visit",
    "Plan of the ground floor",
    "Question about the drain",
    "Re: How the filter plan works",
    "Who pays for the electricity?",
    "Re: Notes from our call",
];

/// A conversation that somebody wrote by hand: working days ago, the hour, from us, and the text.
pub struct Story {
    pub account: &'static str,
    pub name: &'static str,
    pub job: &'static str,
    pub owner: usize,
    pub project: &'static str,
    pub stage: Stage,
    pub stations: i32,
    pub subject: &'static str,
    pub mails: &'static [(i32, u32, bool, &'static str)],
    /// What they answer when somebody writes to them.
    pub later: Option<&'static str>,
}

pub const STORIES: &[Story] = &[
    Story {
        account: "Casa Verde",
        name: "Ines Duarte",
        job: "General manager",
        owner: 0,
        project: "Rooftop bar and gym",
        stage: Proposal,
        stations: 11,
        subject: "Stations for the rooftop",
        mails: &[
            (
                9,
                9,
                true,
                "Hello Ines,\n\nthank you for the tour on Tuesday. Here is what I noted: two bar towers for the roof, and floor stations for the three floors of the gym. I will send the quote this week.\n\nIdris",
            ),
            (
                8,
                14,
                false,
                "Hello Idris,\n\nthat matches my notes. One more thing: the roof has no drain on the north side. Is that a problem?\n\nInes",
            ),
            (
                8,
                16,
                true,
                "Hello Ines,\n\nnot at all. The tower can stand on a small tank that somebody empties once a day, or we bring a drain up through the old laundry shaft. I would take the shaft. It costs one more day, but nobody has to carry anything.\n\nIdris",
            ),
            (
                1,
                10,
                false,
                "Hello Idris,\n\nthe shaft it is. Our board meets next Thursday and I would like to bring them your quote. Can we do the fitting after the spring holidays, so the gym stays open for our guests?\n\nInes",
            ),
        ],
        later: Some(
            "Hello Idris,\n\nperfect, that works for us. It is on the list for Thursday. If Paulo signs the same day, can you still hold the price?\n\nInes",
        ),
    },
    Story {
        account: "Northline Energy",
        name: "Mikkel Thorsen",
        job: "Head of facilities",
        owner: 0,
        project: "All six floors",
        stage: Terms,
        stations: 18,
        subject: "Signed, over to you",
        mails: &[
            (
                6,
                8,
                true,
                "Hello Mikkel,\n\nhere is version 2 with the stations for the canteen taken out and the filter plan for all six floors. You can sign it on the page, no printer needed.\n\nIdris",
            ),
            (
                2,
                13,
                false,
                "Hello Idris,\n\nlegal had one question about the warranty and found the answer in the terms. I have signed. When do you start?\n\nMikkel",
            ),
        ],
        later: Some(
            "Hello Idris,\n\ngreat news. I tell the front desk to expect your people. Bring good shoes, the lift is out this month.\n\nMikkel",
        ),
    },
    Story {
        account: "The Tidewater",
        name: "Aoife Brennan",
        job: "Owner",
        owner: 0,
        project: "Spa and rooms",
        stage: Proposal,
        stations: 8,
        subject: "Your quote for the spa",
        mails: &[
            (
                31,
                10,
                false,
                "Hello Idris,\n\nwe open the spa at Easter and I want no plastic in it. What would eight stations cost us?\n\nAoife",
            ),
            (30, 9, true, "Hello Aoife,\n\nwhat a good reason to open a spa. I will have a quote for you after the visit.\n\nIdris"),
            (
                7,
                11,
                true,
                "Hello Aoife,\n\nhere is the quote for the spa and the two room floors. The slim station fits next to the lockers.\n\nIdris",
            ),
        ],
        later: Some(
            "Hello Idris,\n\nsorry for the silence, we had a flood in the laundry of all things. I look at the quote tonight.\n\nAoife",
        ),
    },
    Story {
        account: "Linden School",
        name: "Jonas Albrecht",
        job: "Building manager",
        owner: 1,
        project: "Canteen and sports hall",
        stage: Terms,
        stations: 16,
        subject: "15 percent for a school?",
        mails: &[
            (
                12,
                9,
                true,
                "Hello Jonas,\n\nthe quote for the canteen and the sports hall is on its way. Sixteen wall stations, fitted in the autumn holidays.\n\nClara",
            ),
            (
                4,
                15,
                false,
                "Hello Clara,\n\nthe town pays for two thirds, the parents for the rest. With 15 percent off the parents can do it this year. Without it we have to wait for the next budget.\n\nJonas",
            ),
            (3, 9, true, "Hello Jonas,\n\nI cannot promise that alone, but I have asked. You will hear from me this week.\n\nClara"),
        ],
        later: Some(
            "Hello Clara,\n\nthe parents' group says thank you, and so do I. Send me the link and the head signs it today.\n\nJonas",
        ),
    },
    Story {
        account: "Papaya Software",
        name: "Rui Cardoso",
        job: "People lead",
        owner: 1,
        project: "New office",
        stage: Qualified,
        stations: 4,
        subject: "New office, 260 thirsty people",
        mails: &[
            (
                3,
                10,
                false,
                "Hello Clara,\n\nwe move in spring. Three floors, one kitchen each, and a roof where everybody wants sparkling water. What do you need from me for a price?\n\nRui",
            ),
            (
                3,
                12,
                true,
                "Hello Rui,\n\nthe plan of the floors and the day you get the keys. Then I can send you a price tomorrow.\n\nClara",
            ),
            (
                1,
                9,
                false,
                "Hello Clara,\n\nthe plan is attached, keys on the first of the month. The architect asks if the stations come in white.\n\nRui",
            ),
        ],
        later: Some(
            "Hello Clara,\n\nwhite it is. Can you also show us the bottle with our logo? The team is already fighting about the colour.\n\nRui",
        ),
    },
    Story {
        account: "Öresund Academy",
        name: "Elin Nordström",
        job: "Head teacher",
        owner: 1,
        project: "Library wing",
        stage: Lead,
        stations: 6,
        subject: "Water in a library?",
        mails: &[
            (
                5,
                13,
                false,
                "Hello,\n\nI saw your station at the school in Aarhus. Our library wing has no kitchen and the nearest tap is two floors down. Could one of these stand near books?\n\nElin Nordström",
            ),
            (
                4,
                8,
                true,
                "Hello Elin,\n\nyes. It has a tray that shuts the water off when something is wrong, and it is quieter than a page being turned. Shall I come and look at the spot?\n\nClara",
            ),
        ],
        later: Some("Hello Clara,\n\nplease do. Mondays after three, when the children are out.\n\nElin"),
    },
    Story {
        account: "Brouwerij Kraan",
        name: "Lotte De Smet",
        job: "Owner",
        owner: 2,
        project: "Taproom",
        stage: Qualified,
        stations: 3,
        subject: "Water next to the beer",
        mails: &[
            (
                6,
                11,
                true,
                "Hello Lotte,\n\nit was good to see the taproom. A bar tower with three taps fits on the left side of the counter, where the old coffee machine is.\n\nMateo",
            ),
            (
                5,
                18,
                false,
                "Hello Mateo,\n\nmy brewer says the pressure drops when we clean the tanks. Would your tower still work then?\n\nLotte",
            ),
        ],
        later: Some(
            "Hello Mateo,\n\nthat settles it, the brewer is happy. Send me the price for one tower and one station for the staff.\n\nLotte",
        ),
    },
    Story {
        account: "Lycée Perrault",
        name: "Camille Renard",
        job: "Bursar",
        owner: 2,
        project: "Two school yards",
        stage: Terms,
        stations: 13,
        subject: "Order number for the yards",
        mails: &[
            (
                10,
                9,
                false,
                "Hello Mateo,\n\nthe town has said yes to the yards. I need your bank details and the number of the quote for the order.\n\nCamille",
            ),
            (
                10,
                14,
                true,
                "Hello Camille,\n\nwonderful. Both are on the first page of the quote. I keep the last week of the holidays free for you.\n\nMateo",
            ),
            (2, 10, false, "Hello Mateo,\n\nthe order is with the head. She signs on Fridays. Please keep the week.\n\nCamille"),
        ],
        later: Some("Hello Mateo,\n\nnoted. If she forgets, I put the page in front of her on Monday.\n\nCamille"),
    },
    Story {
        account: "Zorghuis De Linde",
        name: "Pieter van Dam",
        job: "Practice manager",
        owner: 2,
        project: "Reception and wards",
        stage: Stage::Won,
        stations: 9,
        subject: "It works, thank you",
        mails: &[
            (
                8,
                16,
                false,
                "Hello Mateo,\n\nthe stations run since Monday. The people in ward two sing while they fill their glasses. I did not expect that.\n\nPieter",
            ),
            (
                7,
                9,
                true,
                "Hello Pieter,\n\nthat is the best report I ever got. The first new filters come in six months, you do not have to think of it.\n\nMateo",
            ),
        ],
        later: Some("Hello Mateo,\n\ngood. My sister runs a clinic in Ghent, I gave her your number.\n\nPieter"),
    },
    Story {
        account: "Clínica Aurora",
        name: "Teresa Falcão",
        job: "Head nurse",
        owner: 3,
        project: "Waiting rooms",
        stage: Proposal,
        stations: 7,
        subject: "Quote for the waiting rooms",
        mails: &[
            (
                14,
                9,
                false,
                "Hello Yuki,\n\npatients wait up to an hour here and all we have is a jug. Seven rooms. It has to be easy to clean.\n\nTeresa",
            ),
            (
                9,
                10,
                true,
                "Hello Teresa,\n\nthe quote is on its way. The wall station has no edges and no buttons, one wipe is enough.\n\nYuki",
            ),
            (5, 12, false, "Hello Yuki,\n\nthank you. I passed it on to the owners, they read slowly.\n\nTeresa"),
        ],
        later: Some(
            "Hello Yuki,\n\nthey stopped at the filter plan. Could you explain in two lines what happens if we do not take it?\n\nTeresa",
        ),
    },
    Story {
        account: "Kessler Architects",
        name: "Henrike Baum",
        job: "Office manager",
        owner: 3,
        project: "Studio kitchen",
        stage: Lead,
        stations: 1,
        subject: "One station for a small studio",
        mails: &[
            (44, 14, false, "Hello Yuki,\n\nwe are 85 people and one kitchen. Is that too small for you?\n\nHenrike"),
            (43, 9, true, "Hello Henrike,\n\nnot at all. One floor station does it. When may I come by?\n\nYuki"),
            (24, 10, true, "Hello Henrike,\n\nI am in Leipzig in two weeks. Would the Wednesday suit you?\n\nYuki"),
        ],
        later: Some(
            "Hello Yuki,\n\nyour mail sat under a competition for a town hall. We lost it, so now I have time. Wednesday is fine.\n\nHenrike",
        ),
    },
    Story {
        account: "Mistral Logistics",
        name: "Bastien Colombe",
        job: "Finance director",
        owner: 3,
        project: "Depot canteen",
        stage: Terms,
        stations: 10,
        subject: "Payment in three parts",
        mails: &[
            (27, 9, false, "Hello Yuki,\n\nthe depot wants it, I have to pay for it. Can we do three parts over the year?\n\nBastien"),
            (
                26,
                11,
                true,
                "Hello Bastien,\n\nyes. One third when you sign, one third at the fitting and the last after three months. I have put it in the quote.\n\nYuki",
            ),
            (16, 9, true, "Hello Bastien,\n\nis there something left that I should explain?\n\nYuki"),
        ],
        later: Some("Hello Yuki,\n\nthe year end ate me. Three parts are fine. Give me until Friday.\n\nBastien"),
    },
    Story {
        account: "Hotel Noorderlicht",
        name: "Sanne Visser",
        job: "Head of operations",
        owner: 4,
        project: "Lobby and breakfast room",
        stage: Lead,
        stations: 4,
        subject: "2,000 bottles a month",
        mails: &[
            (
                4,
                11,
                false,
                "Hello Owen,\n\nI counted: we throw away 2,000 plastic bottles a month. My sister's office in Rotterdam has your station. How does it work for a hotel?\n\nSanne",
            ),
            (
                3,
                9,
                true,
                "Hello Sanne,\n\none station in the lobby, one in the breakfast room, glass bottles for the rooms. In Lisbon this paid for itself in fourteen months. May I show you the numbers?\n\nOwen",
            ),
        ],
        later: Some("Hello Owen,\n\nfourteen months would convince even our owner. Tuesday morning, coffee is on us.\n\nSanne"),
    },
    Story {
        account: "Dar Zitoun",
        name: "Salma Idrissi",
        job: "General manager",
        owner: 4,
        project: "Courtyard and pool",
        stage: Qualified,
        stations: 5,
        subject: "In the sun all day",
        mails: &[
            (
                7,
                10,
                false,
                "Hello Owen,\n\nthe courtyard gets 38 degrees in August. Does the water stay cold when the station stands outside?\n\nSalma",
            ),
            (
                7,
                12,
                true,
                "Hello Salma,\n\nin the shade, yes, up to 43 degrees. In full sun we put the chiller inside and only the tap outside. Can you send me a photo of the wall?\n\nOwen",
            ),
            (1, 15, false, "Hello Owen,\n\nthree photos are attached. The blue wall has a kitchen behind it, maybe that helps.\n\nSalma"),
        ],
        later: Some("Hello Owen,\n\nthe blue wall, then. We would like to have it before the season starts in April.\n\nSalma"),
    },
    Story {
        account: "Three Herons Brewery",
        name: "Declan Shea",
        job: "Head brewer",
        owner: 4,
        project: "Second taproom",
        stage: Proposal,
        stations: 4,
        subject: "Same again, please",
        mails: &[
            (
                3,
                16,
                false,
                "Hello Owen,\n\nthe tower in the first taproom is the most used thing in the house after the stout. We open a second one in May. Same again, please, but with the taps on the other side.\n\nDeclan",
            ),
            (
                2,
                9,
                true,
                "Hello Declan,\n\nmirrored taps are no problem. I am writing the quote and will send it as soon as I have the length of the counter.\n\nOwen",
            ),
        ],
        later: Some("Hello Owen,\n\nfour metres twenty. I measured it with a bar towel, so give or take a pint.\n\nDeclan"),
    },
];

/// Name, who owns it, and the steps: working day, kind, title, second subject, text.
type Step = (i32, StepKind, &'static str, Option<&'static str>, &'static str);
pub const SEQUENCES: &[(&str, usize, bool, i64, &[Step])] = &[
    (
        "After the trade fair",
        0,
        true,
        11,
        &[
            (
                0,
                Email,
                "Good to meet you, {name}",
                Some("The water we tasted at the fair"),
                "Hello {name},\n\nit was good to talk at the fair. You asked what a station would mean for {company}. The short answer: no more bottles to carry, and cold water in six seconds.\n\nShall we find ten minutes this week?",
            ),
            (
                2,
                Email,
                "Three places like {company}",
                Some("How a hotel in Lisbon did it"),
                "Hello {name},\n\nhere are three places of about your size and what they saved in the first year.\n\nWhich of them is most like you?",
            ),
            (4, Call, "Call {name} about the fair", None, "Ask what they do for water today, and who decides."),
            (
                7,
                Email,
                "One free water test",
                None,
                "Hello {name},\n\nwe can test your water for free next week. You get the report, whatever you decide.\n\nWould that help?",
            ),
            (
                11,
                Email,
                "Should I close your file?",
                None,
                "Hello {name},\n\nI do not want to fill your inbox. If water is not a topic this year, tell me and I will write again in autumn.",
            ),
        ],
    ),
    (
        "Schools before summer",
        1,
        true,
        9,
        &[
            (
                0,
                Email,
                "Fitting in the holidays, {name}?",
                Some("Water for {company} before summer"),
                "Hello {name},\n\nthe summer holidays are the best time to fit water stations: the building is empty and nobody is in the way. The weeks fill up early.\n\nShould I hold one for {company}?",
            ),
            (3, Task, "Send {name} the leaflet for parents", None, "The one with the drawing."),
            (
                6,
                Email,
                "Who pays for it",
                None,
                "Hello {name},\n\nmost schools pay a third and get the rest from the town. I have a page that explains how to ask for it. Would you like it?",
            ),
            (10, Call, "Call {name} about the summer", None, "Offer two weeks, not one."),
        ],
    ),
    (
        "New from the website",
        4,
        true,
        8,
        &[
            (
                0,
                Email,
                "Your question about water stations",
                None,
                "Hello {name},\n\nthank you for writing to us. So I can answer properly: how many people are at {company} on a normal day?",
            ),
            (1, Call, "Call {name}, new from the website", None, "They wrote to us first, so call early."),
            (
                4,
                Email,
                "A price to start with",
                Some("What it costs, in one line"),
                "Hello {name},\n\nfor a place like {company} it is usually between one and two euros per person and month, all in.\n\nShall I work it out exactly?",
            ),
        ],
    ),
    (
        "Quiet customers",
        2,
        true,
        7,
        &[
            (
                0,
                Email,
                "How is the water, {name}?",
                None,
                "Hello {name},\n\nit has been a while. Is everything running as it should at {company}?",
            ),
            (
                5,
                Email,
                "New filters are due",
                Some("Your filters are a year old"),
                "Hello {name},\n\nfilters work well for a year, then the taste changes. Shall I plan a visit?",
            ),
            (8, Call, "Call {name} about the filters", None, "Ask about the taste first."),
        ],
    ),
    (
        "Clinics, first contact",
        3,
        false,
        5,
        &[
            (
                0,
                Email,
                "Clean water in waiting rooms",
                None,
                "Hello {name},\n\na jug on a table is hard to keep clean. Our wall station has no edges and no buttons.\n\nMay I show you one that is in use near you?",
            ),
            (
                4,
                Email,
                "The hygiene report",
                None,
                "Hello {name},\n\nattached is the report of the laboratory. Page two is the one that matters.",
            ),
            (8, Call, "Call {name}", None, "Mention the clinic in Utrecht."),
        ],
    ),
];
