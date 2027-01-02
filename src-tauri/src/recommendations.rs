//! Orders the home page's popular games by the player's own taste, computed on
//! the PC. The library (what was added, favorited and played, and for how long)
//! and the games removed become a profile of genres, consoles, developers and
//! series. Only the best known games are candidates, so the shelf stays what
//! its title says; the less the player has done, the closer it is to the plain
//! popular list. Nothing leaves the PC.
use crate::database::{error, Database, Result};
use crate::metadata::normalize;
use crate::models::GameMetadata;
use chrono::{DateTime, Utc};
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use tauri::{Manager, State};

const UNKNOWN_DEVELOPER: &str = "Desenvolvedor não informado";
const UNKNOWN_GENRE: &str = "Sem categoria";
/// Games on a shelf; every fifth place goes to a genre the player has not tried.
const SHELF: usize = 16;
const EXPLORE_EVERY: usize = 5;
/// How far down the popular games the shelf may look.
const POPULAR: usize = 200;
/// What all the pages looked at may weigh, next to the library.
const VIEWS_SHARE: f64 = 0.15;

/// One game's pull on the profile; negative when the player turned it down.
#[derive(Debug, Clone)]
struct Signal {
    id: String,
    title: String,
    platform: String,
    genres: Vec<String>,
    developer: Option<String>,
    weight: f64,
    owned: bool,
    removed: bool,
}

fn decay(at: DateTime<Utc>, now: DateTime<Utc>, half_life_days: f64) -> f64 {
    let days = (now - at).num_seconds().max(0) as f64 / 86_400.0;
    0.5f64.powf(days / half_life_days)
}

fn parse_time(value: Option<&str>) -> Option<DateTime<Utc>> {
    DateTime::parse_from_rfc3339(value?)
        .ok()
        .map(|t| t.with_timezone(&Utc))
}

fn clean_genres(list: Option<&Vec<String>>, joined: &str) -> Vec<String> {
    let genres: Vec<String> = match list {
        Some(list) if !list.is_empty() => list.clone(),
        _ => joined.split(" · ").map(String::from).collect(),
    };
    genres
        .into_iter()
        .map(|g| g.trim().to_string())
        .filter(|g| !g.is_empty() && g != UNKNOWN_GENRE && g.len() <= 80)
        .take(12)
        .collect()
}

fn clean_developer(developer: &str) -> Option<String> {
    let developer = developer.trim();
    (!developer.is_empty() && developer != UNKNOWN_DEVELOPER && developer.len() <= 200)
        .then(|| developer.to_string())
}

/// Library games: owning one says a little, playing it says more, with
/// diminishing returns so one long game cannot drown out the rest.
fn library_signals(conn: &Connection, now: DateTime<Utc>) -> Result<Vec<Signal>> {
    Ok(crate::database::library(conn)?
        .into_iter()
        .map(|entry| {
            let hours = entry.item.playtime.max(0) as f64 / 3600.0;
            let added = parse_time(Some(&entry.item.added_at)).unwrap_or(now);
            let at =
                parse_time(entry.item.last_played_at.as_deref()).map_or(added, |p| p.max(added));
            let fresh = (now - added).num_days() < 14;
            let base = if hours > 0.0 || fresh { 2.0 } else { 1.0 };
            let favorite = if entry.item.favorite { 3.0 } else { 0.0 };
            let weight =
                (base + (hours.sqrt() * 1.5).min(6.0) + favorite) * decay(at, now, 60.0).max(0.25);
            Signal {
                genres: clean_genres(entry.game.genres.as_ref(), &entry.game.genre),
                developer: clean_developer(&entry.game.developer),
                id: entry.game.id,
                title: entry.game.title,
                platform: entry.game.platform_id,
                weight,
                owned: true,
                removed: false,
            }
        })
        .collect())
}

/// Removals, and pages the player came back to on another day. One visit says
/// nothing: it is how anyone finds out what a game is.
fn event_signals(conn: &Connection, profile: &str, now: DateTime<Utc>) -> Result<Vec<Signal>> {
    let mut stmt = conn
        .prepare(
            "SELECT game_id,title,platform,genres,developer,kind,amount,at FROM interest_events \
             WHERE profile_id=?1 ORDER BY at",
        )
        .map_err(error)?;
    let rows = stmt
        .query_map([profile], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
                r.get::<_, String>(3)?,
                r.get::<_, Option<String>>(4)?,
                r.get::<_, String>(5)?,
                r.get::<_, f64>(6)?,
                r.get::<_, String>(7)?,
            ))
        })
        .map_err(error)?;
    let mut signals = vec![];
    let mut days: HashMap<String, HashSet<chrono::NaiveDate>> = HashMap::new();
    for row in rows {
        let (id, title, platform, genres, developer, kind, amount, at) = row.map_err(error)?;
        let Some(at) = parse_time(Some(&at)) else {
            continue;
        };
        let (weight, removed) = match kind.as_str() {
            "view" => {
                let seen = days.entry(id.clone()).or_default();
                if !seen.insert(at.date_naive()) || seen.len() < 2 {
                    continue;
                }
                (0.5 * decay(at, now, 21.0), false)
            }
            // Dropped within a quarter hour: not for them. Played longer: still liked.
            "removed" => {
                let weight = if amount < 900.0 {
                    -2.5
                } else {
                    0.5 * (amount / 3600.0).sqrt().min(3.0)
                };
                (weight * decay(at, now, 90.0), true)
            }
            _ => continue,
        };
        signals.push(Signal {
            id,
            title,
            platform,
            genres: clean_genres(serde_json::from_str(&genres).ok().as_ref(), ""),
            developer,
            weight,
            owned: false,
            removed,
        });
    }
    Ok(signals)
}

/// One signal per game. Pages of games the player has or had add nothing, as
/// they are opened to play; the rest together stay a small part of the taste.
fn merge(signals: Vec<Signal>) -> Vec<Signal> {
    let (mut kept, views): (Vec<Signal>, Vec<Signal>) =
        signals.into_iter().partition(|s| s.owned || s.removed);
    let mut games: HashMap<String, Signal> = HashMap::new();
    for signal in kept.drain(..) {
        match games.get_mut(&signal.id) {
            Some(game) => {
                game.weight += signal.weight;
                game.owned |= signal.owned;
                game.removed |= signal.removed;
                if game.genres.is_empty() {
                    game.genres = signal.genres;
                }
            }
            None => {
                games.insert(signal.id.clone(), signal);
            }
        }
    }
    let known: f64 = games.values().map(|s| s.weight.max(0.0)).sum();
    let mut looked: HashMap<String, Signal> = HashMap::new();
    for view in views.into_iter().filter(|s| !games.contains_key(&s.id)) {
        match looked.get_mut(&view.id) {
            Some(game) => game.weight = (game.weight + view.weight).min(1.0),
            None => {
                looked.insert(view.id.clone(), view);
            }
        }
    }
    let total: f64 = looked.values().map(|s| s.weight).sum();
    let most = VIEWS_SHARE * known.max(4.0);
    let scale = if total > most { most / total } else { 1.0 };
    games
        .into_values()
        .chain(looked.into_values().map(|s| Signal {
            weight: s.weight * scale,
            ..s
        }))
        .collect()
}

/// Shares of the player's taste: each genre, console and developer as a
/// fraction of all positive interest, negative where it was turned down.
#[derive(Default, Debug)]
struct Profile {
    genres: HashMap<String, f64>,
    platforms: HashMap<String, f64>,
    developers: HashMap<String, f64>,
}

fn to_shares(map: &mut HashMap<String, f64>) {
    let positive: f64 = map.values().map(|w| w.max(0.0)).sum();
    let total = if positive > 0.0 {
        positive
    } else {
        map.values().map(|w| w.abs()).sum()
    };
    if total > 0.0 {
        map.values_mut().for_each(|w| *w /= total);
    }
}

impl Profile {
    fn from(signals: &[Signal]) -> Self {
        let mut profile = Profile::default();
        for signal in signals {
            // A game split across many genres speaks for each a little less.
            let share = signal.weight / signal.genres.len().max(1) as f64;
            for genre in &signal.genres {
                *profile.genres.entry(genre.clone()).or_default() += share;
            }
            *profile
                .platforms
                .entry(signal.platform.clone())
                .or_default() += signal.weight;
            if let Some(developer) = &signal.developer {
                *profile.developers.entry(developer.clone()).or_default() += signal.weight;
            }
        }
        to_shares(&mut profile.genres);
        to_shares(&mut profile.platforms);
        to_shares(&mut profile.developers);
        profile
    }
}

const STOPWORDS: &[&str] = &[
    "a", "an", "and", "the", "of", "for", "to", "in", "on", "vs", "de", "da", "do", "no", "e",
];
const SEQUEL_WORDS: &[&str] = &[
    "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "deluxe", "dx",
    "plus", "returns", "advance", "remix", "special", "edition", "hd",
];

/// The words a series shares: the title before any subtitle, without
/// trailing sequel numbers. "Gran Turismo 2" and "Gran Turismo 3: A-Spec"
/// both give "gran turismo".
fn title_head(title: &str) -> Vec<String> {
    let cut = [":", " - ", " – ", " — "]
        .iter()
        .filter_map(|separator| title.find(separator))
        .min()
        .unwrap_or(title.len());
    let mut words: Vec<String> = normalize(&title[..cut])
        .split(' ')
        .filter(|w| !w.is_empty())
        .map(String::from)
        .collect();
    while words.len() > 1
        && words.last().is_some_and(|w| {
            w.chars().all(|c| c.is_ascii_digit()) || SEQUEL_WORDS.contains(&w.as_str())
        })
    {
        words.pop();
    }
    words
}

/// A short label for spreading a row across series, without the catalog.
fn series_label(title: &str) -> String {
    title_head(title)
        .into_iter()
        .take(2)
        .collect::<Vec<_>>()
        .join(" ")
}

/// Ordinary words that start many unrelated titles, so alone they never name
/// a franchise: Super Street Fighter II is Street Fighter, not "street".
const COMMON_WORDS: &[&str] = &[
    "action",
    "adventure",
    "adventures",
    "alien",
    "american",
    "ball",
    "battle",
    "big",
    "black",
    "blood",
    "blue",
    "championship",
    "city",
    "classic",
    "combat",
    "dark",
    "dead",
    "death",
    "dragon",
    "dream",
    "fantasy",
    "fighter",
    "fighting",
    "final",
    "fire",
    "football",
    "game",
    "games",
    "golden",
    "grand",
    "great",
    "hero",
    "heroes",
    "house",
    "hunter",
    "island",
    "king",
    "kingdom",
    "knight",
    "land",
    "legend",
    "legends",
    "little",
    "lord",
    "magic",
    "master",
    "mega",
    "metal",
    "monster",
    "night",
    "ninja",
    "party",
    "pinball",
    "power",
    "princess",
    "puzzle",
    "quest",
    "race",
    "racing",
    "real",
    "road",
    "robot",
    "shadow",
    "soccer",
    "space",
    "sports",
    "star",
    "story",
    "street",
    "super",
    "tales",
    "time",
    "tennis",
    "total",
    "ultimate",
    "ultra",
    "world",
    "world's",
    "wrestling",
    "young",
];

/// Words some series put before their name: "Super Mario Kart" and "New
/// Super Mario Bros." belong with "Mario Party" as Mario games.
const SERIES_PREFIXES: &[&str] = &["new super", "super", "new"];

/// The key with each series prefix in front, which titles may also start with.
fn key_variants(key: &str) -> Vec<String> {
    std::iter::once(key.to_string())
        .chain(SERIES_PREFIXES.iter().map(|p| format!("{p} {key}")))
        .collect()
}

fn starts_with_key(norm: &str, key: &str) -> bool {
    norm == key
        || norm
            .strip_prefix(key)
            .is_some_and(|rest| rest.starts_with(' '))
}

fn matches_key(norm: &str, key: &str) -> bool {
    key_variants(key)
        .iter()
        .any(|key| starts_with_key(norm, key))
}

/// One catalog game as recommendations see it.
struct Entry {
    id: i64,
    title: String,
    norm: String,
    platform: String,
    genres: Vec<String>,
    developer: Option<String>,
    /// Community rating from 0 to 100, when anyone rated it.
    rating: Option<f64>,
    count: i64,
    /// A commercial release with box art. Unlicensed entries are mostly
    /// bootlegs, like Tekken 2 for the NES.
    suggestable: bool,
}

/// The catalog in memory, small enough to read once per catalog version so
/// a shelf is computed without touching the disk. Fan hacks, DLC and
/// homebrew are left out: they would make every famous series look generic.
pub struct Snapshot {
    version: String,
    /// Best known first.
    games: Vec<Entry>,
    /// Normalized titles in order, to find every title starting with a key.
    names: Vec<(String, u32)>,
}

static SNAPSHOT: std::sync::Mutex<Option<std::sync::Arc<Snapshot>>> = std::sync::Mutex::new(None);

impl Snapshot {
    fn load(conn: &Connection, version: String, scope: &str) -> Result<Self> {
        let mut stmt = conn
            .prepare(&format!(
                "SELECT g.id, g.name, g.platform, g.developer, g.genres, g.rating, \
                 g.rating_count, IFNULL(g.release_type,'') NOT IN ('Unreleased','Unlicensed') \
                 AND g.id IN (SELECT id FROM images WHERE type='Box - Front') \
                 FROM games g WHERE IFNULL(g.release_type,'') NOT IN ('ROM Hack','DLC','Homebrew','Free') AND {scope} \
                 ORDER BY g.rating_count DESC, g.rating DESC",
            ))
            .map_err(error)?;
        let games: Vec<Entry> = stmt
            .query_map([], |r| {
                let title: String = r.get(1)?;
                let genres: Option<String> = r.get(4)?;
                let count: i64 = r.get(6)?;
                Ok(Entry {
                    id: r.get(0)?,
                    norm: normalize(&title),
                    title,
                    platform: r.get(2)?,
                    developer: r
                        .get::<_, Option<String>>(3)?
                        .as_deref()
                        .and_then(clean_developer),
                    genres: genres
                        .unwrap_or_default()
                        .split(';')
                        .map(str::trim)
                        .filter(|g| !g.is_empty())
                        .map(String::from)
                        .collect(),
                    rating: r
                        .get::<_, Option<f64>>(5)?
                        .filter(|_| count > 0)
                        .map(|r| (r * 20.0).round()),
                    count,
                    suggestable: r.get(7)?,
                })
            })
            .map_err(error)?
            .collect::<std::result::Result<_, _>>()
            .map_err(error)?;
        let mut snapshot = Snapshot {
            version,
            names: Vec::with_capacity(games.len()),
            games,
        };
        for (index, game) in snapshot.games.iter().enumerate() {
            let index = index as u32;
            snapshot.names.push((game.norm.clone(), index));
        }
        snapshot.names.sort();
        Ok(snapshot)
    }

    /// The snapshot for the catalog `conn` holds, loaded again only after the
    /// catalog is rebuilt or the player picks other games to see.
    fn current(conn: &Connection, scope: &str) -> Result<std::sync::Arc<Snapshot>> {
        let version: String = conn
            .query_row("SELECT value FROM meta WHERE key='built_at'", [], |r| {
                r.get(0)
            })
            .optional()
            .map_err(error)?
            .unwrap_or_default();
        let version = format!("{version} {scope}");
        let mut slot = SNAPSHOT.lock().map_err(error)?;
        if let Some(snapshot) = slot.as_ref().filter(|s| s.version == version) {
            return Ok(snapshot.clone());
        }
        let snapshot = std::sync::Arc::new(Snapshot::load(conn, version, scope)?);
        *slot = Some(snapshot.clone());
        Ok(snapshot)
    }

    /// Reads the catalog at `path` into memory in the background, so the
    /// first home page does not wait for it.
    pub fn warm_up(path: std::path::PathBuf, scope: &'static str) {
        std::thread::spawn(move || {
            let loaded =
                Connection::open_with_flags(&path, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
                    .map_err(error)
                    .and_then(|conn| Snapshot::current(&conn, scope).map(|_| ()));
            if let Err(e) = loaded {
                log::warn!("Could not prepare recommendations: {e}");
            }
        });
    }

    /// Titles equal to `key` or continuing it with another word. Normalized
    /// titles hold only letters, digits and spaces, and a space sorts first,
    /// so they sit together right after the key itself.
    fn starting_with<'a>(&'a self, key: &'a str) -> impl Iterator<Item = &'a (String, u32)> + 'a {
        let start = self.names.partition_point(|(norm, _)| norm.as_str() < key);
        self.names[start..]
            .iter()
            .take_while(move |(norm, _)| starts_with_key(norm, key))
    }

    fn titles_with_key(&self, key: &str) -> usize {
        let variants = key_variants(key);
        let titles: HashSet<&str> = variants
            .iter()
            .flat_map(|key| {
                self.starting_with(key)
                    .map(|(norm, _)| norm.as_str())
                    .collect::<Vec<_>>()
            })
            .collect();
        titles.len()
    }
}

/// The franchise a title belongs to, as the shortest start of its name that
/// several catalog titles share without becoming generic: "mario" for Super
/// Mario Kart and Super Mario World, "pokemon" for Pokemon Red Version,
/// "legend of zelda" for A Link to the Past, never "super".
fn franchise_key(snapshot: &Snapshot, title: &str) -> Option<String> {
    let mut words = title_head(title);
    let prefix = SERIES_PREFIXES.iter().find_map(|prefix| {
        let prefix: Vec<&str> = prefix.split(' ').collect();
        (words.len() > prefix.len() && words[..prefix.len()] == prefix[..]).then_some(prefix.len())
    });
    if let Some(length) = prefix {
        words.drain(..length);
    }
    let specific = |key: &str| (2..=150).contains(&snapshot.titles_with_key(key));
    let single = |word: &String| {
        (word.len() >= 4
            && !STOPWORDS.contains(&word.as_str())
            && !COMMON_WORDS.contains(&word.as_str())
            && specific(word))
        .then(|| word.clone())
    };
    // After a prefix the next word names the series: Super Mario Kart is Mario.
    if prefix.is_some() {
        if let Some(key) = words.first().and_then(single) {
            return Some(key);
        }
    }
    for n in 2..=words.len() {
        if STOPWORDS.contains(&words[n - 1].as_str()) {
            continue;
        }
        let key = words[..n].join(" ");
        if specific(&key) {
            return Some(key);
        }
    }
    match prefix {
        None => words.first().and_then(single),
        Some(_) => None,
    }
}

/// Words that mark demos, betas and promotional discs rather than games.
const NOT_GAMES: &[&str] = &[
    "demo",
    "trial",
    "beta",
    "kiosk",
    "sampler",
    "prototype",
    "preview",
    "previews",
    "promo",
    "promotional",
    "dealership",
    "taikenban",
];

#[derive(Debug, Clone)]
struct Candidate {
    id: String,
    /// The LaunchBox id, to look up the full game for the page.
    external: i64,
    norm: String,
    genres: Vec<String>,
    platform: String,
    developer: Option<String>,
    series: String,
    /// How well known and well rated the game is, from 0 to 1.
    quality: f64,
    /// Below 1 once a suggestion was shown again and again without being opened.
    fatigue: f64,
    affinity: f64,
    score: f64,
    primary: String,
    /// No pull either way from the profile: room for discovery.
    explore: bool,
}

impl Candidate {
    fn new(game: &Entry, fatigue: &HashMap<String, f64>) -> Option<Self> {
        if game.norm.split(' ').any(|w| NOT_GAMES.contains(&w)) {
            return None;
        }
        let id = format!("lb-{}", game.id);
        let rating = game.rating.map(|r| (r / 100.0).clamp(0.0, 1.0));
        Some(Candidate {
            fatigue: fatigue.get(&id).copied().unwrap_or(1.0),
            id,
            external: game.id,
            norm: game.norm.clone(),
            series: series_label(&game.title),
            platform: game.platform.clone(),
            developer: game.developer.clone(),
            primary: game.genres.first().cloned().unwrap_or_default(),
            genres: game.genres.clone(),
            quality: 0.6 * ((1.0 + game.count.max(0) as f64).ln() / 1001f64.ln()).min(1.0)
                + 0.4 * rating.unwrap_or(0.5),
            affinity: 0.0,
            score: 0.0,
            explore: false,
        })
    }
}

/// Picks `size` games best first while keeping the row balanced. Each genre
/// gets places in proportion to the player's taste (`quota`); past them, the
/// next game of that genre counts much less, and repeated consoles and series
/// count a little less too. So a player of racing games sees mostly racing,
/// some of their other genres and, every `explore_every` places, a well-liked
/// game from a genre they have not tried.
fn rerank(
    mut pool: Vec<Candidate>,
    size: usize,
    explore_every: Option<usize>,
    quota: impl Fn(&str) -> f64,
) -> Vec<Candidate> {
    let mut picked = vec![];
    let mut genres: HashMap<String, i32> = HashMap::new();
    let mut platforms: HashMap<String, i32> = HashMap::new();
    let mut series: HashMap<String, i32> = HashMap::new();
    while picked.len() < size && !pool.is_empty() {
        let explore_slot = explore_every.is_some_and(|n| picked.len() % n == n - 1);
        let value = |c: &Candidate, explore_only: bool| {
            let repeats = series.get(&c.series).copied().unwrap_or(0);
            if repeats >= 2 || explore_only != c.explore {
                return f64::NEG_INFINITY;
            }
            let used = genres.get(&c.primary).copied().unwrap_or(0);
            let places = quota(&c.primary);
            let genre = if (used as f64) < places {
                0.93f64.powi(used)
            } else {
                0.45f64.powf(used as f64 - places + 1.0)
            };
            let base = if explore_only { c.quality } else { c.score };
            base.max(0.001)
                * c.fatigue
                * genre
                * 0.85f64.powi(platforms.get(&c.platform).copied().unwrap_or(0))
                * 0.5f64.powi(repeats)
        };
        let best = |explore_only: bool| {
            pool.iter()
                .enumerate()
                .map(|(i, c)| (i, value(c, explore_only)))
                .filter(|(_, v)| v.is_finite())
                .max_by(|a, b| a.1.total_cmp(&b.1))
                .map(|(i, _)| i)
        };
        let choice = best(explore_slot).or_else(|| best(!explore_slot));
        let Some(index) = choice else { break };
        let chosen = pool.swap_remove(index);
        *genres.entry(chosen.primary.clone()).or_default() += 1;
        *platforms.entry(chosen.platform.clone()).or_default() += 1;
        *series.entry(chosen.series.clone()).or_default() += 1;
        picked.push(chosen);
    }
    picked
}

fn share(map: &HashMap<String, f64>, key: &str) -> f64 {
    map.get(key).copied().unwrap_or(0.0)
}

/// Each title once, keeping the console the player uses most.
fn distinct(mut games: Vec<Candidate>, profile: &Profile) -> Vec<Candidate> {
    games.sort_by(|a, b| {
        share(&profile.platforms, &b.platform)
            .total_cmp(&share(&profile.platforms, &a.platform))
            .then(b.quality.total_cmp(&a.quality))
    });
    let mut titles = HashSet::new();
    games.retain(|c| titles.insert(c.norm.clone()));
    games
}

/// How much the taste counts: nothing for a new player, and more with each
/// game they add and play.
fn confidence(signals: &[Signal]) -> f64 {
    let known: f64 = signals.iter().map(|s| s.weight.max(0.0)).sum();
    known / (known + 6.0)
}

/// The best known games of a space the player has not got, leaning to what
/// they like.
fn shelf(
    catalog: &Snapshot,
    space: impl Fn(&str) -> bool,
    signals: &[Signal],
    fatigue: &HashMap<String, f64>,
) -> Vec<Candidate> {
    let profile = Profile::from(signals);
    let trust = confidence(signals);
    let had: HashSet<&str> = signals
        .iter()
        .filter(|s| s.owned || s.removed)
        .map(|s| s.id.as_str())
        .collect();
    let titles: HashSet<String> = signals
        .iter()
        .filter(|s| s.owned || s.removed)
        .map(|s| normalize(&s.title))
        .collect();
    let mut liked: Vec<&Signal> = signals
        .iter()
        .filter(|s| s.owned && s.weight > 0.0)
        .collect();
    liked.sort_by(|a, b| b.weight.total_cmp(&a.weight).then_with(|| a.id.cmp(&b.id)));
    let series: HashSet<String> = liked
        .iter()
        .take(5)
        .filter_map(|s| franchise_key(catalog, &s.title))
        .collect();
    let pool: Vec<Candidate> = catalog
        .games
        .iter()
        .filter(|g| g.suggestable && space(&g.platform) && !titles.contains(&g.norm))
        .filter_map(|g| Candidate::new(g, fatigue))
        .filter(|c| !had.contains(c.id.as_str()))
        .take(POPULAR)
        .map(|mut c| {
            c.affinity = c
                .genres
                .iter()
                .map(|g| share(&profile.genres, g))
                .sum::<f64>()
                .clamp(-1.0, 1.0);
            let familiar = series.iter().any(|key| matches_key(&c.norm, key));
            let taste = 0.6 * c.affinity
                + 0.15 * share(&profile.platforms, &c.platform)
                + 0.1
                    * c.developer
                        .as_deref()
                        .map_or(0.0, |d| share(&profile.developers, d))
                + if familiar { 0.2 } else { 0.0 };
            c.score = c.quality + trust * taste;
            c.explore = trust > 0.3 && c.affinity.abs() < 0.03 && !familiar;
            if let Some(primary) = c
                .genres
                .iter()
                .max_by(|a, b| share(&profile.genres, a).total_cmp(&share(&profile.genres, b)))
            {
                c.primary = primary.clone();
            }
            c
        })
        .collect();
    // Places per genre follow the square root of its share, so the favourite
    // one leads without crowding out the player's other tastes.
    let flattened: HashMap<&str, f64> = profile
        .genres
        .iter()
        .filter(|(_, w)| **w > 0.0)
        .map(|(g, w)| (g.as_str(), w.sqrt()))
        .collect();
    let total: f64 = flattened.values().sum();
    let places = (SHELF - SHELF / EXPLORE_EVERY) as f64;
    rerank(
        distinct(pool, &profile),
        SHELF,
        Some(EXPLORE_EVERY),
        |genre| {
            let fair = SHELF as f64 / 5.0;
            let own = flattened
                .get(genre)
                .map_or(1.0, |w| (w / total * places).max(1.0));
            trust * own + (1.0 - trust) * fair
        },
    )
}

/// Games shown often and never opened lose up to a third of their weight, so
/// the shelf slowly turns over without running out of what the player likes.
/// Two weeks without being shown restores them.
fn fatigue(conn: &Connection, profile: &str, now: DateTime<Utc>) -> Result<HashMap<String, f64>> {
    let mut stmt = conn
        .prepare("SELECT game_id,shown,opened,last_shown FROM recommendation_impressions WHERE profile_id=?1")
        .map_err(error)?;
    let rows = stmt
        .query_map([profile], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, i64>(1)?,
                r.get::<_, i64>(2)?,
                r.get::<_, String>(3)?,
            ))
        })
        .map_err(error)?;
    let mut map = HashMap::new();
    for row in rows {
        let (id, shown, opened, last) = row.map_err(error)?;
        let stale = parse_time(Some(&last)).map_or(true, |at| (now - at).num_days() >= 14);
        let ignored = (shown - 2 * opened).clamp(0, 6) as i32;
        map.insert(id, if stale { 1.0 } else { 0.935f64.powi(ignored) });
    }
    Ok(map)
}

/// The popular games of a space, "pc" or "consoles", for this player.
#[tauri::command]
pub async fn recommendations(app: tauri::AppHandle, space: String) -> Result<Vec<Value>> {
    let pc = match space.as_str() {
        "pc" => true,
        "consoles" => false,
        _ => return Err("Espaço desconhecido.".into()),
    };
    tauri::async_runtime::spawn_blocking(move || {
        let now = Utc::now();
        let (signals, fatigue) = {
            let db = app.state::<Database>();
            let conn = db.read()?;
            read_taste(&conn, now)?
        };
        let scope = crate::metadata::scope(&app);
        crate::metadata::with_index(&app, |conn| {
            let catalog = Snapshot::current(conn, scope)?;
            let games = shelf(
                &catalog,
                |platform| (platform == "pc") == pc,
                &signals,
                &fatigue,
            );
            let ids: Vec<i64> = games.iter().map(|c| c.external).collect();
            let mut details = crate::metadata::games_by_ids(conn, &ids)?;
            Ok(ids.iter().filter_map(|id| details.remove(id)).collect())
        })
    })
    .await
    .map_err(error)?
}

fn read_taste(
    conn: &Connection,
    now: DateTime<Utc>,
) -> Result<(Vec<Signal>, HashMap<String, f64>)> {
    let profile = crate::profiles::PLAYER;
    let mut signals = library_signals(conn, now)?;
    signals.extend(event_signals(conn, &profile, now)?);
    Ok((merge(signals), fatigue(conn, &profile, now)?))
}

fn insert_event(
    conn: &Connection,
    profile: &str,
    game: &GameMetadata,
    kind: &str,
    amount: f64,
) -> Result<()> {
    let genres = clean_genres(game.genres.as_ref(), &game.genre);
    conn.execute(
        "INSERT INTO interest_events(profile_id,game_id,title,platform,genres,developer,kind,amount,at) \
         VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9)",
        params![
            profile,
            game.id,
            game.title,
            game.platform_id,
            serde_json::to_string(&genres).map_err(error)?,
            clean_developer(&game.developer),
            kind,
            amount,
            Utc::now().to_rfc3339()
        ],
    )
    .map_err(error)?;
    Ok(())
}

/// Time the player spent on a game's page, sent when they leave it.
#[tauri::command(async)]
pub fn interest_view(game: GameMetadata, seconds: f64, db: State<Database>) -> Result<()> {
    if !(3.0..=3600.0).contains(&seconds)
        || game.id.is_empty()
        || game.id.len() > 200
        || game.title.trim().is_empty()
        || game.title.len() > 300
    {
        return Ok(());
    }
    let conn = db.0.lock().map_err(error)?;
    let profile = crate::profiles::PLAYER;
    insert_event(&conn, &profile, &game, "view", seconds)
}

/// Notes a game leaving the library with how long it was played, before it goes.
pub fn record_removal(conn: &Connection, library_item_id: &str) -> Result<()> {
    let profile = crate::profiles::PLAYER;
    let row: Option<(String, i64)> = conn
        .query_row(
            "SELECT g.metadata, l.playtime FROM library_items l JOIN games g ON g.id=l.game_id \
             WHERE l.id=?1",
            [library_item_id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()
        .map_err(error)?;
    let Some((metadata, playtime)) = row else {
        return Ok(());
    };
    let game: GameMetadata = serde_json::from_str(&metadata).map_err(error)?;
    insert_event(conn, &profile, &game, "removed", playtime as f64)
}

/// Counts the games of a shelf on screen, at most once every six hours each, so
/// coming back to the page often does not wear them out.
#[tauri::command(async)]
pub fn recommendations_seen(ids: Vec<String>, db: State<Database>) -> Result<()> {
    if ids.len() > 200 {
        return Err("Recomendações demais de uma vez.".into());
    }
    let mut conn = db.0.lock().map_err(error)?;
    let profile = crate::profiles::PLAYER;
    let now = Utc::now();
    let recent = (now - chrono::Duration::hours(6)).to_rfc3339();
    let tx = conn.transaction().map_err(error)?;
    for id in ids.iter().filter(|id| !id.is_empty() && id.len() <= 200) {
        tx.execute(
            "INSERT INTO recommendation_impressions(profile_id,game_id,shown,last_shown) VALUES(?1,?2,1,?3) \
             ON CONFLICT(profile_id,game_id) DO UPDATE SET shown=shown+1,last_shown=excluded.last_shown \
             WHERE recommendation_impressions.last_shown < ?4",
            params![profile, id, now.to_rfc3339(), recent],
        )
        .map_err(error)?;
    }
    tx.commit().map_err(error)
}

/// A suggestion the player opened keeps its place.
#[tauri::command(async)]
pub fn recommendation_opened(id: String, db: State<Database>) -> Result<()> {
    let conn = db.0.lock().map_err(error)?;
    let profile = crate::profiles::PLAYER;
    conn.execute(
        "UPDATE recommendation_impressions SET opened=opened+1 WHERE profile_id=?1 AND game_id=?2",
        params![profile, id],
    )
    .map_err(error)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn signal(id: &str, genres: &[&str], weight: f64) -> Signal {
        Signal {
            id: id.into(),
            title: id.into(),
            platform: "snes".into(),
            genres: genres.iter().map(|g| g.to_string()).collect(),
            developer: None,
            weight,
            owned: true,
            removed: false,
        }
    }

    fn entry(title: &str, genre: &str, platform: &str) -> Entry {
        Entry {
            id: 1,
            title: title.into(),
            norm: normalize(title),
            platform: platform.into(),
            genres: vec![genre.into()],
            developer: None,
            rating: None,
            count: 100,
            suggestable: true,
        }
    }

    fn candidate(title: &str, genre: &str, platform: &str, score: f64, explore: bool) -> Candidate {
        let mut c = Candidate::new(&entry(title, genre, platform), &HashMap::new()).unwrap();
        c.score = score;
        c.explore = explore;
        c
    }

    #[test]
    fn title_heads_drop_subtitles_and_sequel_numbers() {
        assert_eq!(title_head("Gran Turismo 2"), ["gran", "turismo"]);
        assert_eq!(title_head("Gran Turismo 3: A-Spec"), ["gran", "turismo"]);
        assert_eq!(title_head("Mega Man X"), ["mega", "man"]);
        assert_eq!(
            title_head("Legend of Zelda, The - A Link to the Past"),
            ["legend", "of", "zelda"]
        );
        assert_eq!(
            title_head("Street Fighter II Turbo"),
            ["street", "fighter", "ii", "turbo"]
        );
        assert!(matches_key("gran turismo 4", "gran turismo"));
        assert!(matches_key("super mario world", "mario"));
        assert!(matches_key("new super mario bros", "mario"));
        assert!(!matches_key("super metroid", "mario"));
        assert!(COMMON_WORDS.contains(&"street") && !COMMON_WORDS.contains(&"mario"));
        assert!(!matches_key("gran turismos", "gran turismo"));
    }

    #[test]
    fn removed_games_count_against_their_genres() {
        let profile = Profile::from(&[
            signal("a", &["Racing"], 4.0),
            signal("b", &["Racing", "Sports"], 2.0),
            signal("c", &["Horror"], -2.5),
        ]);
        assert!(profile.genres["Racing"] > profile.genres["Sports"]);
        assert!(profile.genres["Horror"] < 0.0);
        let positive: f64 = profile.genres.values().filter(|w| **w > 0.0).sum();
        assert!((positive - 1.0).abs() < 1e-9);
    }

    #[test]
    fn pages_looked_at_stay_a_small_part_of_the_taste() {
        let view = |id: &str| Signal {
            owned: false,
            ..signal(id, &["Horror"], 0.5)
        };
        let mut signals = vec![signal("mine", &["Racing"], 10.0)];
        signals.extend((0..30).map(|i| view(&format!("lb-{i}"))));
        // Its own page is opened to play it.
        signals.push(view("mine"));
        let merged = merge(signals);
        let of = |id: &str| merged.iter().find(|s| s.id == id).unwrap().weight;
        assert!((of("mine") - 10.0).abs() < 1e-9);
        let views: f64 = merged.iter().filter(|s| !s.owned).map(|s| s.weight).sum();
        assert!((views - 1.5).abs() < 1e-9, "{views}");
        assert!(Profile::from(&merged).genres["Horror"] < 0.14);
    }

    #[test]
    fn a_page_counts_only_when_the_player_comes_back_another_day() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE interest_events(profile_id TEXT, game_id TEXT, title TEXT, platform TEXT,
             genres TEXT, developer TEXT, kind TEXT, amount REAL, at TEXT);",
        )
        .unwrap();
        let now = Utc::now();
        let view = |id: &str, days: i64, minutes: i64| {
            let at = now - chrono::Duration::days(days) + chrono::Duration::seconds(minutes);
            conn.execute(
                "INSERT INTO interest_events(profile_id,game_id,title,platform,genres,developer,kind,amount,at) \
                 VALUES('default',?1,?1,'snes','[\"Racing\"]',NULL,'view',300,?2)",
                params![id, at.to_rfc3339()],
            )
            .unwrap();
        };
        view("once", 3, 0);
        view("same day", 3, 0);
        view("same day", 3, 1);
        view("came back", 3, 0);
        view("came back", 1, 0);
        let found = event_signals(&conn, "default", now).unwrap();
        assert_eq!(
            found.iter().map(|s| s.id.as_str()).collect::<Vec<_>>(),
            ["came back"]
        );
    }

    #[test]
    fn a_shelf_is_popular_first_and_leans_to_what_is_played() {
        let mut games = vec![];
        for (at, genre) in ["Sports", "Racing", "Puzzle", "Fighting"]
            .iter()
            .enumerate()
        {
            for (n, name) in ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot"]
                .iter()
                .enumerate()
            {
                let mut game = entry(&format!("{name} {genre}"), genre, "snes");
                game.id = (at * 10 + n) as i64;
                game.count = 900 - (at * 10 + n) as i64;
                games.push(game);
            }
        }
        games.push(Entry {
            id: 99,
            ..entry("Other space", "Racing", "pc")
        });
        games.sort_by_key(|g| -g.count);
        let catalog = Snapshot {
            version: String::new(),
            names: vec![],
            games,
        };
        let consoles = |platform: &str| platform != "pc";
        let none = HashMap::new();
        let new = shelf(&catalog, consoles, &[], &none);
        assert_eq!(new.len(), SHELF);
        assert_eq!(new[0].norm, "alpha sports");
        assert!(new.iter().all(|c| c.platform == "snes"));
        let mine = [Signal {
            id: "lb-30".into(),
            ..signal("alpha Fighting", &["Fighting"], 12.0)
        }];
        let played = shelf(&catalog, consoles, &mine, &none);
        assert!(
            played[..3].iter().all(|c| c.primary == "Fighting"),
            "{played:?}"
        );
        assert!(played.iter().all(|c| c.id != "lb-30"), "a game they have");
        assert!(
            played.iter().any(|c| c.primary != "Fighting"),
            "nothing else"
        );
    }

    /// Prints this PC's own shelves: LINCE_TEST_DATA=<app data folder>.
    #[test]
    #[ignore]
    fn shows_this_computers_shelves() {
        let data = std::path::PathBuf::from(std::env::var("LINCE_TEST_DATA").unwrap());
        let open = |name: &str| {
            Connection::open_with_flags(data.join(name), rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
                .unwrap()
        };
        let (signals, fatigue) = read_taste(&open("lince.sqlite"), Utc::now()).unwrap();
        let catalog = Snapshot::load(&open("launchbox/launchbox.sqlite"), "1".into(), "1").unwrap();
        println!("trust {:.2}", confidence(&signals));
        for pc in [true, false] {
            let space = |platform: &str| (platform == "pc") == pc;
            let started = std::time::Instant::now();
            let games = shelf(&catalog, space, &signals, &fatigue);
            println!("pc={pc} in {:?}", started.elapsed());
            for (c, plain) in games
                .iter()
                .zip(shelf(&catalog, space, &[], &HashMap::new()))
            {
                println!("  {:36} {:12} | {}", c.norm, c.primary, plain.norm);
            }
        }
    }

    #[test]
    fn rerank_spreads_genres_and_saves_room_to_explore() {
        let names = [
            "alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel",
        ];
        let mut pool: Vec<Candidate> = names
            .iter()
            .enumerate()
            .map(|(i, n)| {
                candidate(
                    &format!("Racer {n}"),
                    "Racing",
                    "psx",
                    1.0 - i as f64 * 0.01,
                    false,
                )
            })
            .collect();
        pool.extend(
            names[..4]
                .iter()
                .map(|n| candidate(&format!("Fighter {n}"), "Fighting", "psx", 0.5, false)),
        );
        pool.push(candidate("Puzzle", "Puzzle", "snes", 0.05, true));
        let row = rerank(pool, 10, Some(5), |_| 2.0);
        let racing = row.iter().filter(|c| c.primary == "Racing").count();
        assert!(racing >= 4 && racing <= 7, "{racing} racing games");
        assert!(row.iter().any(|c| c.primary == "Fighting"));
        assert_eq!(row[4].primary, "Puzzle");
        assert_eq!(row[0].norm, "racer alpha");
    }

    #[test]
    fn franchises_gather_series_prefixes_from_the_catalog() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE meta(key TEXT, value TEXT); INSERT INTO meta VALUES('built_at','1');
             CREATE TABLE games(id INTEGER, platform TEXT, name TEXT, year INTEGER, developer TEXT,
               genres TEXT, players INTEGER, rating REAL, rating_count INTEGER, release_type TEXT);
             CREATE TABLE images(id INTEGER, type TEXT);",
        )
        .unwrap();
        let titles = [
            "Super Mario Kart",
            "Super Mario World",
            "Mario Party",
            "New Super Mario Bros.",
            "Mario Lemieux Hockey Hack",
            "Super Metroid",
            "Metroid Fusion",
            "Street Fighter II",
            "Street Racer",
        ];
        for (i, title) in titles.iter().enumerate() {
            let kind = if title.ends_with("Hack") {
                "ROM Hack"
            } else {
                "Released"
            };
            conn.execute(
                "INSERT INTO games VALUES(?1,'snes',?2,1993,'Nintendo','Platform',1,4.0,?3,?4)",
                params![i as i64, title, 100 - i as i64, kind],
            )
            .unwrap();
            conn.execute("INSERT INTO images VALUES(?1,'Box - Front')", [i as i64])
                .unwrap();
        }
        let catalog = Snapshot::load(&conn, "1".into(), "1").unwrap();
        assert_eq!(catalog.games.len(), titles.len() - 1, "hacks are left out");
        assert_eq!(
            franchise_key(&catalog, "Super Mario Kart").as_deref(),
            Some("mario")
        );
        assert_eq!(
            franchise_key(&catalog, "Metroid Fusion").as_deref(),
            Some("metroid")
        );
        assert_eq!(franchise_key(&catalog, "Super Street Fighter II"), None);
    }

    #[test]
    fn demos_are_not_suggested() {
        let demo = entry("Gran Turismo 4: Prius Trial Version", "Racing", "ps2");
        assert!(Candidate::new(&demo, &HashMap::new()).is_none());
    }

    #[test]
    fn rerank_keeps_at_most_two_of_a_series() {
        let pool = (0..6)
            .map(|i| candidate(&format!("Gran Turismo {i}"), "Racing", "psx", 1.0, false))
            .collect();
        assert_eq!(rerank(pool, 6, None, |_| 6.0).len(), 2);
    }
}
