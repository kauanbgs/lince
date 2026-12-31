//! Compares catalog titles with the names sources give their releases.
//!
//! The two rarely spell a game alike: "Baldur's Gate III" is released as
//! "Baldurs Gate 3 v4.1", and "Cuphead: 'Don't Deal with the Devil'" as plain
//! "Cuphead". Spelling is evened out first, then a release matches when it
//! holds the whole title, or when its own name, without version and edition,
//! is exactly another name of the game.

use std::collections::{hash_map::DefaultHasher, HashSet};
use std::hash::{Hash, Hasher};

/// Release words that end the game's name: "Hades v1.38", "Hades GOTY".
const ENDINGS: &[&str] = &[
    "goty", "repack", "build", "update", "dlc", "dlcs", "multi", "pc", "portable", "fitgirl", "dodi", "elamigos",
    "gog", "steamrip", "rune", "codex", "skidrow", "cpy", "plaza", "tenoke", "flt", "razor1911", "empress", "reloaded",
];
/// Words before "Edition" that name the edition, not the game.
const EDITIONS: &[&str] = &[
    "anniversary", "collectors", "complete", "definitive", "deluxe", "digital", "directors", "cut", "enhanced", "extended",
    "gold", "goty", "game", "of", "year", "java", "komplete", "launch", "legendary", "premium", "special", "standard",
    "super", "ultimate", "windows",
];

/// A title as evened-out words: lowercase, without accents, punctuation,
/// "the", "and" or "&", and with roman numerals as digits.
fn words(title: &str) -> Vec<String> {
    let mut plain = String::with_capacity(title.len());
    let mut chars = title.chars().peekable();
    let mut digit = false;
    while let Some(c) = chars.next() {
        // "Hades 2.0" is a version, not "Hades 2": its digits stay one word.
        let decimal = digit && c == '.' && chars.peek().is_some_and(char::is_ascii_digit);
        digit = c.is_ascii_digit() || decimal;
        match c {
            '.' if decimal => {}
            // "Assassin's" and "Assassins" are one word; "Sekiro™:" has no mark.
            '\'' | '\u{2019}' | '\u{2018}' | '`' | '™' | '®' | '©' => {}
            c if c.is_alphanumeric() => plain.extend(crate::metadata::fold(c).to_lowercase()),
            _ => plain.push(' '),
        }
    }
    let all: Vec<&str> = plain.split_whitespace().collect();
    let kept: Vec<&str> = all.iter().copied().filter(|w| !matches!(*w, "the" | "and")).collect();
    let kept = if kept.is_empty() { all } else { kept };
    kept.iter()
        .enumerate()
        .map(|(i, word)| number(word, i.checked_sub(1).map(|p| kept[p])).unwrap_or(word).to_string())
        .collect()
}
/// "X" alone stays a letter: "Mega Man X" is not "Mega Man 10".
fn number(word: &str, previous: Option<&str>) -> Option<&'static str> {
    let previous = previous?;
    Some(match word {
        "i" if matches!(previous, "part" | "episode" | "chapter" | "volume") => "1",
        "ii" => "2",
        "iii" => "3",
        "iv" => "4",
        "v" => "5",
        "vi" => "6",
        "vii" => "7",
        "viii" => "8",
        "ix" => "9",
        "xi" => "11",
        "xii" => "12",
        "xiii" => "13",
        "xiv" => "14",
        "xv" => "15",
        "xvi" => "16",
        _ => return None,
    })
}

/// A title with its words joined, so "S.T.A.L.K.E.R." meets "STALKER" and
/// "Spider-Man" meets "Spiderman", and where each word starts, so "Rust"
/// still does not match "Trust".
pub struct Key {
    text: String,
    /// Byte offsets where a word starts, and the end of the text.
    edges: Vec<usize>,
}
impl Key {
    pub fn new(title: &str) -> Self {
        let mut text = String::new();
        let mut edges = Vec::new();
        for word in words(title) {
            edges.push(text.len());
            text.push_str(&word);
        }
        edges.push(text.len());
        Self { text, edges }
    }
    pub fn as_str(&self) -> &str {
        &self.text
    }
    pub fn is_empty(&self) -> bool {
        self.text.is_empty()
    }
    /// Whether `start..end` covers whole words. Scripts written without
    /// spaces, such as Japanese, have no word edges to respect.
    pub fn whole_words(&self, start: usize, end: usize) -> bool {
        let edge = |at: usize| {
            self.edges.binary_search(&at).is_ok()
                || self.text[at..].chars().next().is_some_and(|c| !c.is_ascii())
                || self.text[..at].chars().next_back().is_some_and(|c| !c.is_ascii())
        };
        edge(start) && edge(end)
    }
    /// Whether the title is in here as itself, and not as part of the longer
    /// name of `another` game: "DOOM Eternal" holds "DOOM" but isn't it.
    pub fn names(&self, title: &Key, another: impl Fn(&str) -> bool) -> bool {
        !title.is_empty()
            && self.text.match_indices(title.as_str()).any(|(at, found)| self.names_at(at, at + found.len(), &another))
    }
    pub fn names_at(&self, start: usize, end: usize, another: impl Fn(&str) -> bool) -> bool {
        self.whole_words(start, end)
            && !self.edges.iter().filter(|&&from| from <= start).any(|&from| {
                self.edges.iter().filter(|&&to| to >= end && to - from > end - start).any(|&to| {
                    // "Hades Deluxe Edition" is still Hades.
                    let edition = from == start && self.is_edition(end, to);
                    !edition && another(&self.text[from..to])
                })
            })
    }
    fn is_edition(&self, start: usize, end: usize) -> bool {
        self.edges
            .windows(2)
            .filter(|word| word[0] >= start && word[1] <= end)
            .map(|word| &self.text[word[0]..word[1]])
            .all(|word| word == "edition" || EDITIONS.contains(&word))
    }
}

/// Every name in the catalog, to tell a game from others that share words
/// with it. Kept as hashes: only whether a name exists is ever asked.
#[derive(Default)]
pub struct Titles(HashSet<u64>);
impl Titles {
    pub fn add(&mut self, name: &str) {
        let key = Key::new(name);
        if !key.is_empty() {
            self.0.insert(hash(key.as_str()));
        }
    }
    pub fn has(&self, name: &str) -> bool {
        self.0.contains(&hash(name))
    }
}
fn hash(name: &str) -> u64 {
    let mut hasher = DefaultHasher::new();
    name.hash(&mut hasher);
    hasher.finish()
}

/// The game's own name inside a title: nothing from the first bracket, "+" or
/// "/" on, and no version, edition or release group.
pub fn core(title: &str) -> String {
    let mut name = title.trim();
    while let Some(close) = match name.chars().next() {
        Some('[') => name.find(']'),
        Some('(') => name.find(')'),
        _ => None,
    } {
        name = name[close + 1..].trim_start();
    }
    let name = name.split(['(', '[', '{', '+', '|', '/', '–', '—']).next().unwrap_or(name);
    let mut words = words(name);
    let version = |w: &str| {
        w.strip_prefix('v').or(w.strip_prefix("multi")).is_some_and(|n| n.starts_with(|c: char| c.is_ascii_digit()))
    };
    if let Some(end) = (1..words.len()).find(|&i| {
        ENDINGS.contains(&words[i].as_str())
            || version(&words[i])
            || words[i..].starts_with(&["game".into(), "of".into(), "year".into()])
    }) {
        words.truncate(end);
    }
    if let Some(edition) = (1..words.len()).find(|&i| words[i] == "edition") {
        let mut end = edition;
        while end > 1 && EDITIONS.contains(&words[end - 1].as_str()) {
            end -= 1;
        }
        // An unknown word before "Edition" may belong to the name.
        if end < edition {
            words.truncate(end);
        }
    }
    words.concat()
}

/// The part before a subtitle, as in "Cuphead: 'Don't Deal with the Devil'".
pub fn before_subtitle(title: &str) -> Option<&str> {
    title.split_once(": ").or_else(|| title.split_once(" - ")).map(|(name, _)| name.trim())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn holds(release: &str, title: &str) -> bool {
        Key::new(release).names(&Key::new(title), |_| false)
    }
    #[test]
    fn evens_out_spelling() {
        for (release, title) in [
            ("Baldurs Gate 3 v4.1.1 + DLC", "Baldur's Gate III"),
            ("Grand Theft Auto 5 Premium", "Grand Theft Auto V"),
            ("Pokemon - Emerald Version (USA, Europe)", "Pokémon Emerald Version"),
            ("Ratchet and Clank (USA)", "Ratchet & Clank"),
            ("Witcher 3 Wild Hunt GOTY", "The Witcher 3: Wild Hunt"),
            ("Legend of Zelda, The - A Link to the Past (USA)", "The Legend of Zelda: A Link to the Past"),
            ("STALKER 2 Heart of Chornobyl", "S.T.A.L.K.E.R. 2: Heart of Chornobyl"),
            ("Marvels Spiderman Remastered", "Marvel's Spider-Man Remastered"),
            ("Sekiro Shadows Die Twice", "Sekiro™: Shadows Die Twice"),
            ("The Last of Us Part 1", "The Last of Us: Part I"),
            ("ゼルダの伝説 (Japan)", "ゼルダ"),
        ] {
            assert!(holds(release, title), "{release} / {title}");
        }
    }
    #[test]
    fn keeps_other_games_apart() {
        for (release, title) in [
            ("Trust No One", "Rust"),
            ("Doomsday Hunters", "Doom"),
            ("Mega Man 10", "Mega Man X"),
            ("Dark Souls 2", "Dark Souls III"),
            ("Hades 2.0", "Hades II"),
            ("Anything", ""),
        ] {
            assert!(!holds(release, title), "{release} / {title}");
        }
    }
    #[test]
    fn finds_the_name_of_a_release() {
        for (title, expected) in [
            ("Cuphead (v1.3.4 + DLC, MULTi12) [FitGirl Repack]", "cuphead"),
            ("Cuphead.v1.3.4-RUNE", "cuphead"),
            ("[PC] Cuphead", "cuphead"),
            ("Batman: Arkham Asylum Game of the Year Edition", "batmanarkhamasylum"),
            ("Tomb Raider (2013)", "tombraider"),
            ("Minecraft: Java Edition", "minecraft"),
            ("Call of Duty Modern Warfare", "callofdutymodernwarfare"),
            ("Pokemon Gold", "pokemongold"),
            ("PC Building Simulator", "pcbuildingsimulator"),
        ] {
            assert_eq!(core(title), expected, "{title}");
        }
    }
}
