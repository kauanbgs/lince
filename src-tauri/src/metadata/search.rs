//! Finds games by what players type: words in any order or missing, typing
//! mistakes, "2" for "II", "spiderman" for "Spider-Man", "gta" for its name.
//! The names stay in memory, so nothing is read from disk for each key.
//! `src/utils/titleSearch.ts` follows the same rules for the lists on screen.
use std::collections::HashMap;

/// Words that say little: a search may leave them out, or have them in excess.
const SMALL: [&str; 5] = ["the", "of", "and", "a", "s"];
const ROMAN: [&str; 16] = [
    "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv", "xvi",
];
const SHORT: [(&str, &str); 25] = [
    ("ac", "assassin creed"),
    ("botw", "breath wild"),
    ("cod", "call duty"),
    ("cs", "counter strike"),
    ("csgo", "counter strike"),
    ("dbz", "dragon ball z"),
    ("dkc", "donkey kong country"),
    ("dmc", "devil may cry"),
    ("ff", "final fantasy"),
    ("gow", "god war"),
    ("gta", "grand theft auto"),
    ("kh", "kingdom hearts"),
    ("mgs", "metal gear solid"),
    ("mk", "mortal kombat"),
    ("mk", "mario kart"),
    ("nfs", "need speed"),
    ("oot", "ocarina time"),
    ("pes", "pro evolution soccer"),
    ("rdr", "red dead redemption"),
    ("re", "resident evil"),
    ("sf", "street fighter"),
    ("smb", "super mario bros"),
    ("smw", "super mario world"),
    ("tlou", "last us"),
    ("totk", "tears kingdom"),
];
/// Below this many results, names close to what was typed are added after them.
const FEW: usize = 5;

struct Name {
    game: u32,
    start: u32,
    len: u8,
}
pub struct Search {
    /// Every word of every name, sorted.
    words: Vec<Box<str>>,
    /// For each word, where its names start in `places`.
    offsets: Vec<u32>,
    places: Vec<u32>,
    names: Vec<Name>,
    /// The words of each name that matter, in order.
    spelled: Vec<u32>,
    /// The catalog's id of each game and how much its fame helps it.
    games: Vec<(i64, f32)>,
}

fn meaningful<'a>(words: &[&'a str]) -> Vec<&'a str> {
    let kept: Vec<&str> = words.iter().filter(|word| !SMALL.contains(word)).copied().collect();
    if kept.is_empty() { words.to_vec() } else { kept }
}

/// Mistakes between two words, a swap of neighbours counting as one: in the
/// whole word, and in its start, for one still being typed.
fn mistakes(typed: &[u8], word: &[u8], most: usize) -> (usize, usize) {
    let mut before = vec![0; word.len() + 1];
    let mut last: Vec<usize> = (0..=word.len()).collect();
    for i in 1..=typed.len() {
        let mut row = vec![i; word.len() + 1];
        for j in 1..=word.len() {
            let change = usize::from(typed[i - 1] != word[j - 1]);
            row[j] = (last[j] + 1).min(row[j - 1] + 1).min(last[j - 1] + change);
            if i > 1 && j > 1 && typed[i - 1] == word[j - 2] && typed[i - 2] == word[j - 1] {
                row[j] = row[j].min(before[j - 2] + 1);
            }
        }
        if row.iter().min().is_some_and(|least| *least > most) {
            return (most + 1, most + 1);
        }
        before = std::mem::replace(&mut last, row);
    }
    (last[word.len()], *last.iter().min().unwrap_or(&0))
}

#[derive(Clone, Copy, PartialEq)]
enum Effort {
    /// Every word as typed, whole or its start.
    Exact,
    /// Words with typing mistakes too.
    Close,
    /// One of three or more words may be missing, and only long ones mistyped.
    Partial,
}

impl Search {
    /// From each name already normalized, with its game and the game's votes.
    pub fn new(list: impl Iterator<Item = (i64, String, i64)>) -> Self {
        let mut games: Vec<(i64, f32)> = Vec::new();
        let mut known: HashMap<i64, u32> = HashMap::new();
        let mut ids: HashMap<Box<str>, u32> = HashMap::new();
        let mut names = Vec::new();
        let mut spelled: Vec<u32> = Vec::new();
        let mut pairs: Vec<(u32, u32)> = Vec::new();
        for (id, text, votes) in list {
            let game = *known.entry(id).or_insert_with(|| {
                games.push((id, 0.55 * (votes.max(0) as f32).ln_1p()));
                games.len() as u32 - 1
            });
            let all: Vec<&str> = text.split(' ').filter(|word| !word.is_empty()).collect();
            let mut number = |word: &str| match ids.get(word) {
                Some(id) => *id,
                None => {
                    let id = ids.len() as u32;
                    ids.insert(word.into(), id);
                    id
                }
            };
            let name = names.len() as u32;
            pairs.extend(all.iter().map(|word| (number(word), name)));
            let start = spelled.len() as u32;
            spelled.extend(meaningful(&all).iter().take(255).map(|word| number(word)));
            names.push(Name { game, start, len: (spelled.len() as u32 - start) as u8 });
        }
        let mut words: Vec<(Box<str>, u32)> = ids.into_iter().collect();
        words.sort_unstable();
        let mut order = vec![0u32; words.len()];
        for (at, (_, id)) in words.iter().enumerate() {
            order[*id as usize] = at as u32;
        }
        for word in &mut spelled {
            *word = order[*word as usize];
        }
        for pair in &mut pairs {
            pair.0 = order[pair.0 as usize];
        }
        pairs.sort_unstable();
        pairs.dedup();
        let mut offsets = vec![0u32; words.len() + 1];
        for (word, _) in &pairs {
            offsets[*word as usize + 1] += 1;
        }
        for at in 1..offsets.len() {
            offsets[at] += offsets[at - 1];
        }
        Self {
            words: words.into_iter().map(|(word, _)| word).collect(),
            offsets,
            places: pairs.into_iter().map(|(_, name)| name).collect(),
            names,
            spelled,
            games,
        }
    }

    fn word(&self, text: &str) -> Option<u32> {
        self.words.binary_search_by(|word| (**word).cmp(text)).ok().map(|at| at as u32)
    }
    fn names_with(&self, word: u32) -> &[u32] {
        &self.places[self.offsets[word as usize] as usize..self.offsets[word as usize + 1] as usize]
    }

    /// The ways to read what was typed, with what each costs.
    fn readings(&self, query: &str) -> Vec<(Vec<String>, f32)> {
        let typed: Vec<&str> = query.split(' ').filter(|word| !word.is_empty()).collect();
        let base: Vec<String> = meaningful(&typed).into_iter().map(String::from).collect();
        let mut all = vec![(base.clone(), 0.0)];
        let with = |from: &[String], at: usize, take: usize, put: Vec<String>| {
            let mut words = from.to_vec();
            words.splice(at..at + take, put);
            words
        };
        // "tekken3", "re4"
        let mut apart = Vec::new();
        for word in &base {
            let letters = word.trim_end_matches(|c: char| c.is_ascii_digit());
            let digits = word.len() - letters.len();
            if letters.len() >= 2 && (1..=2).contains(&digits) && letters.bytes().all(|c| c.is_ascii_lowercase()) {
                apart.extend([letters.to_string(), word[letters.len()..].to_string()]);
            } else {
                apart.push(word.clone());
            }
        }
        if apart != base {
            all.push((apart.clone(), 0.2));
        }
        for (at, word) in apart.iter().enumerate() {
            for (_, long) in SHORT.iter().filter(|(short, _)| short == word) {
                all.push((with(&apart, at, 1, long.split(' ').map(String::from).collect()), 0.3));
            }
        }
        for (at, word) in base.iter().enumerate() {
            // "assassins" is "assassin s" in the names, as "Assassin's" has an apostrophe.
            if let Some(owner) = word.strip_suffix('s').filter(|owner| owner.len() > 3 && self.word(owner).is_some()) {
                all.push((with(&base, at, 1, vec![owner.into()]), 0.1));
            }
            if word.is_ascii() && word.len() >= 5 {
                // From one letter on the left: "fzero" is "F-Zero".
                for cut in 1..=word.len() - 2 {
                    let (left, right) = word.split_at(cut);
                    if self.word(left).is_some() && self.word(right).is_some() {
                        all.push((with(&base, at, 1, vec![left.into(), right.into()]), 0.4));
                    }
                }
            }
            if let Some(next) = base.get(at + 1) {
                let joined = format!("{word}{next}");
                if self.word(&joined).is_some() {
                    all.push((with(&base, at, 2, vec![joined]), 0.4));
                }
            }
        }
        all.truncate(32);
        all
    }

    /// The words of the names that `typed` may stand for, the closest first.
    fn candidates(&self, typed: &str, last: bool, alone: bool, inside: bool, effort: Effort) -> Vec<(u32, f32)> {
        let mut found: Vec<(u32, f32)> = self.word(typed).map(|word| (word, 0.0)).into_iter().collect();
        let number = typed.bytes().all(|c| c.is_ascii_digit());
        let same = if number {
            typed.parse::<usize>().ok().and_then(|n| ROMAN.get(n.wrapping_sub(1))).map(|roman| roman.to_string())
        } else {
            ROMAN.iter().position(|roman| *roman == typed).map(|at| (at + 1).to_string())
        };
        found.extend(same.and_then(|word| self.word(&word)).map(|word| (word, 0.2)));
        if last || (typed.len() > 1 && !number) {
            let from = self.words.partition_point(|word| **word < *typed);
            let cost = if last && !number { 0.3 } else { 0.6 };
            found.extend(
                self.words[from..]
                    .iter()
                    .enumerate()
                    .take_while(|(_, word)| word.starts_with(typed))
                    .skip_while(|(_, word)| ***word == *typed)
                    .map(|(at, _)| ((from + at) as u32, cost)),
            );
        }
        if inside && typed.len() >= 3 && !number {
            let middle = self.words.iter().enumerate();
            found.extend(
                middle
                    .filter(|(_, word)| word.len() > typed.len() && !word.starts_with(typed) && word.contains(typed))
                    .map(|(at, _)| (at as u32, 1.0)),
            );
        }
        let most = match typed.len() {
            0..=2 => 0,
            // With a word missing already, a short one must be right.
            3 | 4 if effort == Effort::Partial => 0,
            3 => usize::from(!alone),
            4..=7 => 1,
            _ => 2,
        };
        if effort != Effort::Exact && most > 0 && !number {
            let first = typed.as_bytes()[0];
            let from = self.words.partition_point(|word| word.as_bytes()[0] < first);
            for (at, word) in self.words[from..].iter().enumerate() {
                if word.as_bytes()[0] != first {
                    break;
                }
                if word.len() + most < typed.len() || (!last && word.len() > typed.len() + most) {
                    continue;
                }
                let (whole, start) = mistakes(typed.as_bytes(), word.as_bytes(), most);
                if whole > 0 && whole <= most {
                    found.push(((from + at) as u32, 1.5 * whole as f32));
                } else if last && typed.len() >= 4 && start > 0 && start <= most {
                    found.push(((from + at) as u32, 1.5 * start as f32 + 0.5));
                }
            }
        }
        found.sort_by(|a, b| a.1.total_cmp(&b.1));
        found
    }

    fn look(&self, query: &str, inside: bool, effort: Effort, best: &mut HashMap<u32, f32>) {
        // For each name: the words found, the last one of them, and their cost.
        let mut state = vec![(0u8, 0u8, 0f32); self.names.len()];
        let mut touched: Vec<u32> = Vec::new();
        for (words, price) in self.readings(query) {
            let missing = usize::from(effort == Effort::Partial && words.len() >= 3);
            for name in touched.drain(..) {
                state[name as usize] = (0, 0, 0.0);
            }
            let mut meant = Vec::with_capacity(words.len());
            for (at, word) in words.iter().enumerate().take(32) {
                let found = self.candidates(word, at + 1 == words.len(), words.len() == 1, inside, effort);
                for (word, cost) in &found {
                    for name in self.names_with(*word) {
                        let (count, last, total) = &mut state[*name as usize];
                        if *last == at as u8 + 1 {
                            continue;
                        }
                        if *count == 0 {
                            touched.push(*name);
                        }
                        *count += 1;
                        *last = at as u8 + 1;
                        *total += cost;
                    }
                }
                if found.is_empty() && missing == 0 {
                    break;
                }
                meant.push(found.into_iter().collect::<HashMap<u32, f32>>());
            }
            for at in &touched {
                let (count, _, total) = state[*at as usize];
                let lacking = words.len() - count as usize;
                if lacking > missing {
                    continue;
                }
                let name = &self.names[*at as usize];
                let spelled = &self.spelled[name.start as usize..name.start as usize + name.len as usize];
                let begins = lacking == 0
                    && spelled.len() >= meant.len()
                    && meant.iter().zip(spelled).all(|(meant, word)| meant.get(word).is_some_and(|cost| *cost < 0.5));
                let whole = begins
                    && spelled.len() == meant.len()
                    && meant.iter().zip(spelled).all(|(meant, word)| meant[word] < 0.3);
                let extra = spelled.len().saturating_sub(words.len()) as f32;
                let score = total + price + 3.0 * lacking as f32 + 0.25 * extra
                    - self.games[name.game as usize].1
                    - if begins { BEGINS } else { 0.0 }
                    - if whole { WHOLE } else { 0.0 };
                let slot = best.entry(name.game).or_insert(f32::MAX);
                *slot = slot.min(score);
            }
        }
    }

    /// The games a normalized text finds, the likeliest first. `inside` also
    /// takes words that only contain it ("craft" in "Minecraft").
    pub fn find(&self, query: &str, inside: bool) -> Vec<i64> {
        let mut found: Vec<u32> = Vec::new();
        for effort in [Effort::Exact, Effort::Close, Effort::Partial] {
            if found.len() >= FEW || (effort == Effort::Partial && !found.is_empty()) {
                break;
            }
            let mut best = HashMap::new();
            self.look(query, inside, effort, &mut best);
            for game in &found {
                best.remove(game);
            }
            let mut more: Vec<(u32, f32)> = best.into_iter().collect();
            more.sort_by(|a, b| a.1.total_cmp(&b.1).then(a.0.cmp(&b.0)));
            found.extend(more.into_iter().map(|(game, _)| game));
        }
        found.into_iter().map(|game| self.games[game as usize].0).collect()
    }
}

/// What a title earns for starting with what was typed, and for being it.
const BEGINS: f32 = 3.0;
const WHOLE: f32 = 3.0;

#[cfg(test)]
mod tests {
    use super::*;
    fn found(typed: &str, inside: bool) -> Vec<i64> {
        let names = [
            (1, "super mario 64", 900),
            (2, "grand theft auto v", 900),
            (2, "gta v", 900),
            (3, "grand theft auto iv", 800),
            (4, "spider man 2", 500),
            (5, "assassin s creed ii", 500),
            (6, "crash bandicoot", 700),
            (7, "legend of zelda ocarina of time", 950),
            (8, "minecraft", 900),
            (9, "resident evil 4", 800),
            (10, "resident evil", 850),
            (11, "red dead redemption 2", 800),
            (12, "red dead redemption", 850),
        ];
        Search::new(names.iter().map(|(id, name, votes)| (*id, name.to_string(), *votes))).find(typed, inside)
    }
    #[test]
    fn finds_what_players_mean() {
        for (typed, game) in [
            ("mario 64", 1),
            ("64 mario", 1),
            ("gta 5", 2),
            ("gta iv", 3),
            ("spiderman 2", 4),
            ("assassins creed 2", 5),
            ("crash bandicot", 6),
            ("carsh bandi", 6),
            ("zelda ocarina", 7),
            ("re4", 9),
            ("resident evil", 10),
            ("red dead 2", 11),
            ("red dead", 12),
            // One word too many.
            ("crash bandicoot psx", 6),
        ] {
            assert_eq!(found(typed, false).first(), Some(&game), "{typed}");
        }
        assert!(found("qwerty", false).is_empty());
        assert!(found("", false).is_empty());
    }
    #[test]
    fn the_middle_of_a_word_counts_only_in_the_whole_list() {
        assert!(found("craft", false).is_empty());
        assert_eq!(found("craft", true), [8]);
    }
}
