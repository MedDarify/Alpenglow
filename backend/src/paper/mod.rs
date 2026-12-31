//! A sheet of A4, put together from simple parts and drawn as a PDF.

mod pdf;

#[derive(Debug)]
pub struct Fact {
    pub label: String,
    pub value: String,
}

#[derive(Debug)]
pub struct Head {
    pub text: String,
    /// Numbers stand on the right.
    pub right: bool,
}

#[derive(Debug)]
pub enum Block {
    Table {
        title: String,
        heads: Vec<Head>,
        rows: Vec<Vec<String>>,
        /// The last rows, in bold.
        sums: Vec<Vec<String>>,
    },
    Words {
        title: String,
        lines: Vec<String>,
    },
    /// Two lines to sign on: what stands under the line, and the name when it is signed.
    Sign([(String, Option<String>); 2]),
}

#[derive(Debug)]
pub struct Paper {
    /// The name of the file, without ".pdf".
    pub file: String,
    pub company: String,
    pub title: String,
    pub intro: String,
    pub facts: Vec<Fact>,
    pub blocks: Vec<Block>,
    pub foot: String,
}

pub fn fact(label: &str, value: impl Into<String>) -> Fact {
    Fact { label: label.into(), value: value.into() }
}

/// The names of the columns. A ">" in front puts a column on the right.
pub fn heads(names: &[&str]) -> Vec<Head> {
    names.iter().map(|n| Head { text: n.trim_start_matches('>').into(), right: n.starts_with('>') }).collect()
}

impl Paper {
    pub fn pdf(&self) -> Vec<u8> {
        pdf::draw(self)
    }
}

/// "Riverside School" becomes "riverside-school".
pub fn file_name(text: &str) -> String {
    let plain: String = text.to_lowercase().chars().map(|c| if c.is_ascii_alphanumeric() { c } else { '-' }).collect();
    plain.split('-').filter(|p| !p.is_empty()).collect::<Vec<_>>().join("-")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_of_files() {
        assert_eq!(file_name("Proposal, Café & Söhne 12%"), "proposal-caf-s-hne-12");
    }

    #[test]
    fn a_long_paper_goes_on_with_a_second_page() {
        let row = |n: usize| vec![format!("Deal {n} \\ (with é)"), "€1,000".into()];
        let paper = |rows| Paper {
            file: "a".into(),
            company: "Saltmere".into(),
            title: "Report".into(),
            intro: "word ".repeat(60),
            facts: vec![fact("Booked", "$1"), fact("Quota", "$2")],
            blocks: vec![
                Block::Table {
                    title: "Deals".into(),
                    heads: heads(&["Deal", ">Value"]),
                    rows: (0..rows).map(row).collect(),
                    sums: vec![vec!["All".into(), "$9".into()]],
                },
                Block::Words { title: "Note".into(), lines: vec!["Hello".into()] },
                Block::Sign([("You".into(), Some("Ada Dahl".into())), ("Us".into(), None)]),
            ],
            foot: "Made today".into(),
        };
        let count = |pdf: Vec<u8>| String::from_utf8_lossy(&pdf).matches("/Type /Page\n").count();
        assert!(paper(3).pdf().starts_with(b"%PDF-1."));
        assert_eq!((count(paper(3).pdf()), count(paper(40).pdf())), (1, 2));
    }
}
