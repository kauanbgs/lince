//! Achievements of PC games: which ones exist, with their names, icons and
//! rarity, comes from Steam's public list; which ones the player has comes
//! from the files the game's Steam library keeps on this computer. Nothing is
//! unlocked or sent anywhere, and no account is needed.
use crate::{
    achievements::{Achievement, AchievementSet, LiveUnlock},
    database::{error, Database, Result},
    models::GameMetadata,
};
use std::{
    collections::HashSet,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::Duration,
};
use tauri::Manager;

const SCHEMA: &str = "https://api.steampowered.com/IPlayerService/GetGameAchievements/v1/";
const SEARCH: &str = "https://store.steampowered.com/api/storesearch/";
const ICONS: &str = "https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps";
/// Names and rarity change little; a week old is fresh enough.
const FRESH: Duration = Duration::from_secs(7 * 24 * 60 * 60);
/// Steam's test app, which some games run under instead of their own.
const TEST_APP: u64 = 480;
/// A stats file is a few kilobytes; anything far larger is something else.
const MAX_FILE: u64 = 8 * 1024 * 1024;

fn read(path: &Path) -> Option<String> {
    let size = std::fs::metadata(path)
        .ok()
        .filter(|meta| meta.is_file())?
        .len();
    if size > MAX_FILE {
        return None;
    }
    Some(
        String::from_utf8_lossy(&std::fs::read(path).ok()?)
            .trim_start_matches('\u{feff}')
            .into(),
    )
}

// ---- Which game it is ----

/// The Steam app number written next to the game, if any.
fn local_app(program: &Path) -> Option<u64> {
    let folder = program.parent()?;
    // Engines keep the program deep inside the game's folder.
    let inner = [
        "binaries", "bin", "bin64", "win64", "win32", "x64", "x86", "retail", "release", "wingdk",
    ];
    let mut root = folder;
    for _ in 0..4 {
        let name = root.file_name()?.to_string_lossy().to_lowercase();
        match root.parent() {
            Some(parent) if inner.contains(&name.as_str()) => root = parent,
            _ => break,
        }
    }
    if let Some(app) = steam_install(root) {
        return Some(app);
    }
    let mut level = vec![root.to_path_buf()];
    let mut seen = 0;
    for _ in 0..6 {
        let mut next = Vec::new();
        for dir in level {
            for entry in std::fs::read_dir(dir).into_iter().flatten().flatten() {
                seen += 1;
                if seen > 5_000 {
                    return None;
                }
                let Ok(kind) = entry.file_type() else {
                    continue;
                };
                if kind.is_dir() {
                    next.push(entry.path());
                } else if let Some(app) = app_in(&entry.path()) {
                    return Some(app);
                }
            }
        }
        level = next;
    }
    None
}
/// A game installed by Steam: its manifest sits two folders up.
fn steam_install(root: &Path) -> Option<u64> {
    let common = root.parent()?;
    let apps = common.parent()?;
    if !common.file_name()?.eq_ignore_ascii_case("common") {
        return None;
    }
    let folder = root.file_name()?.to_string_lossy().to_lowercase();
    std::fs::read_dir(apps).ok()?.flatten().find_map(|entry| {
        let name = entry.file_name().to_string_lossy().to_lowercase();
        let app = name
            .strip_prefix("appmanifest_")?
            .strip_suffix(".acf")?
            .parse()
            .ok()?;
        let manifest = read(&entry.path())?.to_lowercase();
        manifest
            .lines()
            .filter_map(|line| line.trim().strip_prefix("\"installdir\""))
            .any(|value| value.trim().trim_matches('"') == folder)
            .then_some(app)
    })
}
fn app_in(path: &Path) -> Option<u64> {
    let name = path.file_name()?.to_string_lossy().to_lowercase();
    let valid = |app: &u64| *app > 0 && *app != TEST_APP;
    if name == "steam_appid.txt" {
        return read(path)?
            .split_whitespace()
            .next()?
            .parse()
            .ok()
            .filter(valid);
    }
    let settings = [
        "steam_emu.ini",
        "steam_api.ini",
        "steam_api64.ini",
        "cream_api.ini",
        "onlinefix.ini",
        "steamconfig.ini",
        "valve.ini",
        "tenoke.ini",
    ];
    if !settings.contains(&name.as_str()) {
        return None;
    }
    let text = read(path)?;
    ["realappid", "appid", "id"].iter().find_map(|wanted| {
        text.lines().find_map(|line| {
            let (key, value) = line.split_once('=')?;
            (key.trim().to_lowercase() == *wanted)
                .then(|| {
                    value
                        .trim()
                        .trim_matches('"')
                        .split(['#', ';', ' '])
                        .next()?
                        .parse()
                        .ok()
                })
                .flatten()
                .filter(valid)
        })
    })
}
fn client() -> Result<reqwest::blocking::Client> {
    reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(20))
        .user_agent(concat!("Lince/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(error)
}
const UNREACHABLE: &str = "Não foi possível buscar as conquistas na Steam. Confira sua conexão.";

fn get(url: &str, query: &[(&str, &str)]) -> Result<serde_json::Value> {
    client()?
        .get(url)
        .query(query)
        .send()
        .and_then(|response| response.error_for_status())
        .and_then(|response| response.json())
        .map_err(|e| {
            log::warn!("Steam did not answer: {}", e.without_url());
            UNREACHABLE.into()
        })
}
fn letters(name: &str) -> String {
    name.to_lowercase()
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect()
}
/// The same game sold again under a longer name.
const EDITIONS: [&str; 9] = [
    "remastered",
    "enhanced",
    "enhancededition",
    "definitiveedition",
    "completeedition",
    "directorscut",
    "gameoftheyearedition",
    "gotyedition",
    "specialedition",
];
/// The game with this name, or an edition of it; one that is only similar
/// would show another game's list. Remakes share the original's name, so the
/// one Steam tells apart by its year comes first.
fn named(found: &serde_json::Value, title: &str, year: i64) -> Option<u64> {
    let title = title.trim();
    let title = title.strip_suffix(&format!("({year})")).unwrap_or(title);
    let wanted = letters(title);
    if wanted.is_empty() {
        return None;
    }
    let apps: Vec<(String, u64)> = found["items"]
        .as_array()?
        .iter()
        .filter(|item| item["type"] == "app")
        .filter_map(|item| Some((letters(item["name"].as_str()?), item["id"].as_u64()?)))
        .collect();
    let with = |ending: &str| {
        let name = format!("{wanted}{ending}");
        apps.iter()
            .find(|(found, _)| *found == name)
            .map(|(_, app)| *app)
    };
    with(&year.to_string())
        .or_else(|| with(""))
        .or_else(|| EDITIONS.iter().find_map(|edition| with(edition)))
}

// ---- What the player has ----

struct Folders {
    roaming: PathBuf,
    local: PathBuf,
    documents: PathBuf,
    public: PathBuf,
    program_data: PathBuf,
    steam: Vec<PathBuf>,
}
impl Folders {
    #[cfg(windows)]
    fn of(app: &tauri::AppHandle) -> Option<Self> {
        let var = |name: &str| std::env::var_os(name).map(PathBuf::from);
        Some(Self {
            roaming: var("APPDATA")?,
            local: var("LOCALAPPDATA")?,
            documents: app.path().document_dir().ok()?,
            public: var("PUBLIC")?.join("Documents"),
            program_data: var("ProgramData")?,
            steam: var("ProgramFiles(x86)")
                .into_iter()
                .map(|dir| dir.join("Steam"))
                .collect(),
        })
    }
    /// Under Wine, Windows' folders live inside its drive.
    #[cfg(not(windows))]
    fn of(app: &tauri::AppHandle) -> Option<Self> {
        let home = app.path().home_dir().ok()?;
        let prefix =
            std::env::var_os("WINEPREFIX").map_or_else(|| home.join(".wine"), PathBuf::from);
        let drive = prefix.join("drive_c");
        let user = drive.join("users").join(home.file_name()?);
        Some(Self {
            roaming: user.join("AppData/Roaming"),
            local: user.join("AppData/Local"),
            documents: user.join("Documents"),
            public: drive.join("users/Public/Documents"),
            program_data: drive.join("ProgramData"),
            steam: vec![home.join(".steam/steam"), home.join(".local/share/Steam")],
        })
    }
    /// Where the Steam libraries games ship with keep this game's stats.
    fn files(&self, app: u64) -> Vec<PathBuf> {
        let at = |base: &Path, path: &str| base.join(path.replace("{app}", &app.to_string()));
        let mut files = Vec::new();
        for path in [
            "Goldberg SteamEmu Saves/{app}/achievements.json",
            "GSE Saves/{app}/achievements.json",
            "EMPRESS/remote/{app}/achievements.json",
            "Steam/CODEX/{app}/achievements.ini",
            "SmartSteamEmu/{app}/User/Achievements.ini",
            "CreamAPI/{app}/stats/CreamAPI.Achievements.cfg",
            ".1911/{app}/achievement",
        ] {
            files.push(at(&self.roaming, path));
        }
        for path in [
            "Steam/CODEX/{app}/achievements.ini",
            "Steam/RUNE/{app}/achievements.ini",
            "OnlineFix/{app}/Stats/Achievements.ini",
            "OnlineFix/{app}/Achievements.ini",
            "EMPRESS/{app}/remote/{app}/achievements.json",
        ] {
            files.push(at(&self.public, path));
        }
        for path in [
            "RLD!/{app}/achievements.ini",
            "Steam/Player/{app}/stats/achievements.ini",
            "Steam/RLD!/{app}/stats/achievements.ini",
            "Steam/dodi/{app}/stats/achievements.ini",
        ] {
            files.push(at(&self.program_data, path));
        }
        for base in [&self.documents, &self.local] {
            files.push(at(base, "SKIDROW/{app}/SteamEmu/UserStats/achiev.ini"));
            files.push(at(base, "Player/{app}/SteamEmu/UserStats/achiev.ini"));
        }
        // The real Steam's own copy of what the account has.
        for steam in &self.steam {
            for user in std::fs::read_dir(steam.join("userdata"))
                .into_iter()
                .flatten()
                .flatten()
            {
                files.push(at(&user.path(), "config/librarycache/{app}.json"));
            }
        }
        files
    }
    /// The internal names, in lowercase, of the achievements unlocked.
    fn unlocked(&self, app: u64) -> HashSet<String> {
        self.files(app)
            .iter()
            .filter_map(|path| read(path))
            .flat_map(|text| unlocked(&text))
            .collect()
    }
}
fn yes(value: &str) -> bool {
    matches!(
        value.trim().trim_matches('"').to_lowercase().as_str(),
        "1" | "true"
    )
}
/// Reads any of those files: each library writes its own way, and only names
/// in the game's list count afterwards, so what else it finds does no harm.
fn unlocked(text: &str) -> HashSet<String> {
    let mut names = HashSet::new();
    if let Ok(json) = serde_json::from_str::<serde_json::Value>(text) {
        in_json(&json, &mut names);
        return names;
    }
    let mut section = String::new();
    for line in text.lines().map(str::trim) {
        if let Some(name) = line
            .strip_prefix('[')
            .and_then(|rest| rest.strip_suffix(']'))
        {
            section = name.trim().to_lowercase();
        } else if let Some((key, value)) = line.split_once('=') {
            let (key, value) = (key.trim().trim_matches('"').to_lowercase(), value.trim());
            match key.as_str() {
                "achieved" | "haveachieved" | "unlocked" if yes(value) => {
                    names.insert(section.clone());
                }
                // A little-endian number in hexadecimal.
                "state" if value.starts_with("01") => {
                    names.insert(section.clone());
                }
                // NAME=1 or NAME=1@time, inside one section for all.
                _ if value == "1"
                    || value.starts_with("1@")
                    || value.eq_ignore_ascii_case("true") =>
                {
                    names.insert(key);
                }
                _ => {}
            }
        } else {
            // NAME 1 time
            let mut words = line.split_whitespace();
            if let (Some(name), Some("1")) = (words.next(), words.next()) {
                names.insert(name.to_lowercase());
            }
        }
    }
    names
}
fn in_json(value: &serde_json::Value, names: &mut HashSet<String>) {
    let done = |entry: &serde_json::Value| {
        ["earned", "achieved", "Achieved", "bAchieved", "unlocked"]
            .iter()
            .any(|key| entry[*key] == true || entry[*key] == 1)
    };
    match value {
        serde_json::Value::Array(entries) => entries.iter().for_each(|entry| in_json(entry, names)),
        serde_json::Value::Object(entries) => {
            if done(value) {
                for key in ["strID", "name", "Name", "id"] {
                    names.extend(value[key].as_str().map(str::to_lowercase));
                }
            }
            for (name, entry) in entries {
                if done(entry) {
                    names.insert(name.to_lowercase());
                }
                in_json(entry, names);
            }
        }
        _ => {}
    }
}

// ---- The list ----

struct Listed {
    name: String,
    achievement: Achievement,
}
fn list(app: u64, body: &serde_json::Value) -> Vec<Listed> {
    let text = |value: &serde_json::Value| value.as_str().unwrap_or_default().trim().to_string();
    let icon = |value: &serde_json::Value| {
        let icon = text(value);
        if icon.is_empty() || icon.starts_with("https://") {
            icon
        } else {
            format!("{ICONS}/{app}/{icon}")
        }
    };
    let entries = body["response"]["achievements"].as_array();
    entries
        .into_iter()
        .flatten()
        .filter(|a| a["archived"] != true)
        .enumerate()
        .map(|(index, a)| {
            let rarity = &a["player_percent_unlocked"];
            let rarity = rarity
                .as_f64()
                .or_else(|| rarity.as_str()?.parse().ok())
                .unwrap_or(0.0);
            let name = text(&a["internal_name"]);
            let title = Some(text(&a["localized_name"])).filter(|title| !title.is_empty());
            Listed {
                achievement: Achievement {
                    id: index as u64 + 1,
                    title: title.unwrap_or_else(|| name.clone()),
                    description: text(&a["localized_desc"]),
                    points: 0,
                    badge_url: icon(&a["icon"]),
                    locked_badge_url: icon(&a["icon_gray"]),
                    rarity,
                    rarity_hardcore: rarity,
                    kind: if a["hidden"] == true {
                        "hidden".into()
                    } else {
                        String::new()
                    },
                    unlocked: false,
                    unlocked_hardcore: false,
                },
                name: name.to_lowercase(),
            }
        })
        .collect()
}
/// The game's list, kept on disk so it opens at once and offline.
fn schema(handle: &tauri::AppHandle, app: u64, language: &str) -> Result<Vec<Listed>> {
    let folder = handle
        .path()
        .app_data_dir()
        .map_err(error)?
        .join("achievements");
    let path = folder.join(format!("steam-{app}-{language}.json"));
    let saved = || serde_json::from_str::<serde_json::Value>(&read(&path)?).ok();
    let fresh = std::fs::metadata(&path)
        .and_then(|meta| meta.modified())
        .is_ok_and(|at| at.elapsed().is_ok_and(|age| age < FRESH));
    if let Some(body) = fresh.then(saved).flatten() {
        return Ok(list(app, &body));
    }
    match get(
        SCHEMA,
        &[("appid", &app.to_string()), ("language", language)],
    ) {
        Ok(body) => {
            if let Err(e) = std::fs::create_dir_all(&folder)
                .and_then(|()| std::fs::write(&path, body.to_string()))
            {
                log::warn!("Could not keep the achievement list: {e}");
            }
            Ok(list(app, &body))
        }
        Err(message) => saved().map(|body| list(app, &body)).ok_or(message),
    }
}

struct Game {
    title: String,
    year: i64,
    cover: String,
    program: PathBuf,
    known: Option<u64>,
    language: &'static str,
}
fn game(db: &Database, id: &str) -> Result<Game> {
    let conn = db.read()?;
    let (metadata, program): (String, String) = conn
        .query_row(
            "SELECT g.metadata,l.source_path FROM library_items l JOIN games g ON g.id=l.game_id WHERE l.id=?1",
            [id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .map_err(|_| "Este jogo não está mais na sua biblioteca.".to_string())?;
    let metadata: GameMetadata = serde_json::from_str(&metadata).map_err(error)?;
    let known = conn
        .query_row(
            "SELECT game_id FROM achievement_games WHERE library_item_id=?1",
            [id],
            |r| r.get(0),
        )
        .ok()
        .filter(|app| *app > 0);
    let settings = conn
        .query_row("SELECT value FROM settings WHERE key='app'", [], |r| {
            r.get::<_, String>(0)
        })
        .ok()
        .and_then(|value| serde_json::from_str::<serde_json::Value>(&value).ok());
    let language = match settings.as_ref().and_then(|s| s["language"].as_str()) {
        Some(language) if language.starts_with("pt") => "brazilian",
        Some(language) if language.starts_with("es") => "latam",
        _ => "english",
    };
    Ok(Game {
        title: metadata.title,
        year: metadata.year as i64,
        cover: metadata.cover_url.unwrap_or_default(),
        program: program.into(),
        known,
        language,
    })
}
/// The game's app number, remembered once found.
fn app_of(db: &Database, id: &str, game: &Game) -> Result<Option<u64>> {
    if let Some(app) = game.known {
        return Ok(Some(app));
    }
    let app = match local_app(&game.program) {
        Some(app) => Some(app),
        None => named(
            &get(
                SEARCH,
                &[("term", &game.title), ("cc", "US"), ("l", "english")],
            )?,
            &game.title,
            game.year,
        ),
    };
    crate::achievements::remember(db, id, app.unwrap_or(0))?;
    Ok(app)
}

/// None when Steam has no achievements for the game.
pub fn read_set(handle: &tauri::AppHandle, id: &str) -> Result<Option<AchievementSet>> {
    let db = handle.state::<Database>();
    let game = game(&db, id)?;
    let Some(app) = app_of(&db, id, &game)? else {
        return Ok(None);
    };
    let listed = schema(handle, app, game.language)?;
    if listed.is_empty() {
        crate::achievements::remember(&db, id, 0)?;
        return Ok(None);
    }
    let have = Folders::of(handle)
        .map(|folders| folders.unlocked(app))
        .unwrap_or_default();
    let achievements = listed
        .into_iter()
        .map(
            |Listed {
                 name,
                 mut achievement,
             }| {
                achievement.unlocked = have.contains(&name);
                achievement
            },
        )
        .collect();
    Ok(Some(AchievementSet {
        source: "steam",
        game_id: app,
        title: game.title,
        icon_url: game.cover,
        hardcore: false,
        achievements,
    }))
}

/// Watches a running game for new unlocks, away from the thread that waits
/// for it: the list may have to come from the network first.
pub struct Watch(Arc<AtomicBool>);
impl Watch {
    pub fn start(handle: &tauri::AppHandle, id: &str) -> Self {
        let ended = Arc::new(AtomicBool::new(false));
        let (handle, id, stop) = (handle.clone(), id.to_string(), ended.clone());
        std::thread::spawn(move || {
            if let Err(message) = watch(&handle, &id, &stop) {
                log::warn!("PC achievements are not being watched: {message}");
            }
        });
        Self(ended)
    }
}
impl Drop for Watch {
    fn drop(&mut self) {
        self.0.store(true, Ordering::Relaxed);
    }
}
fn watch(handle: &tauri::AppHandle, id: &str, ended: &AtomicBool) -> Result<()> {
    use crate::in_game::achievement_notice;
    let db = handle.state::<Database>();
    let game = game(&db, id)?;
    let Some(app) = app_of(&db, id, &game)? else {
        return Ok(());
    };
    let folders = Folders::of(handle).ok_or("Windows' folders are unknown.")?;
    let mut have = folders.unlocked(app);
    let listed = schema(handle, app, game.language)?;
    if listed.is_empty() {
        return Ok(());
    }
    achievement_notice::prepare(handle, id);
    let mut count = 0;
    loop {
        // Read once more after the game ends: many write on the way out.
        let last = ended.load(Ordering::Relaxed);
        let now = folders.unlocked(app);
        for item in listed
            .iter()
            .filter(|item| now.contains(&item.name) && !have.contains(&item.name))
        {
            count += 1;
            if !last {
                achievement_notice::announce(
                    handle,
                    &LiveUnlock {
                        library_item_id: id.into(),
                        achievement_id: item.achievement.id,
                        points: 0,
                        hardcore: false,
                    },
                );
            }
        }
        // A file caught while being written reads as empty: keep what was seen.
        have.extend(now);
        if last {
            break;
        }
        std::thread::sleep(Duration::from_secs(2));
    }
    achievement_notice::finish(handle);
    crate::achievements::announce_session(handle, id, &game.title, count, 0);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn names(text: &str) -> Vec<String> {
        let mut names: Vec<_> = unlocked(text)
            .into_iter()
            .filter(|name| name.starts_with("ach"))
            .collect();
        names.sort();
        names
    }
    #[test]
    fn reads_every_way_the_unlocks_are_written() {
        for text in [
            r#"{"ACH_ONE":{"earned":true,"earned_time":1},"ACH_TWO":{"earned":false}}"#,
            r#"[["achievements",{"data":{"vecHighlight":[{"strID":"ACH_ONE","bAchieved":true},{"strID":"ACH_TWO","bAchieved":false}]}}]]"#,
            "[SteamAchievements]\r\nCount=1\r\n00000=ACH_ONE\r\n[ACH_ONE]\r\nAchieved=1\r\nUnlockTime=5\r\n[ACH_TWO]\r\nAchieved=0\r\n",
            "[ACH_ONE]\nachieved=true\ntimestamp=9\n[ACH_TWO]\nachieved=false\n",
            "[ACH_ONE]\nState=01000000\nTime=11223344\n[ACH_TWO]\nState=00000000\n",
            "[ACHIEVE_DATA]\nACH_ONE=1@0@1700000000\nACH_TWO=0@0@0\n",
            "ACH_ONE 1 1700000000\nACH_TWO 0 0\n",
        ] {
            assert_eq!(names(text), ["ach_one"], "{text}");
        }
        assert!(names("").is_empty());
        assert!(names("{\"ACH_ONE\":{\"ear").is_empty());
    }
    #[test]
    fn joins_the_unlocks_of_every_folder_for_that_game_only() {
        let root = std::env::temp_dir().join(format!("lince-unlocks-{}", uuid::Uuid::new_v4()));
        let folders = Folders {
            roaming: root.join("roaming"),
            local: root.join("local"),
            documents: root.join("documents"),
            public: root.join("public"),
            program_data: root.join("data"),
            steam: vec![root.join("steam")],
        };
        assert!(folders.unlocked(7).is_empty());
        for (path, text) in [
            (
                "roaming/GSE Saves/7/achievements.json",
                r#"{"ACH_A":{"earned":true}}"#,
            ),
            (
                "public/OnlineFix/7/Stats/Achievements.ini",
                "[ACH_B]\nachieved=true\n",
            ),
            (
                "steam/userdata/99/config/librarycache/7.json",
                r#"[["achievements",{"data":{"vecHighlight":[{"strID":"ACH_C","bAchieved":true}]}}]]"#,
            ),
            (
                "public/Steam/RUNE/8/achievements.ini",
                "[ACH_D]\nAchieved=1\n",
            ),
        ] {
            let path = root.join(path);
            std::fs::create_dir_all(path.parent().unwrap()).unwrap();
            std::fs::write(path, text).unwrap();
        }
        let have = folders.unlocked(7);
        assert!(["ach_a", "ach_b", "ach_c"]
            .iter()
            .all(|name| have.contains(*name)));
        assert!(!have.contains("ach_d"));
        std::fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn finds_the_app_number_beside_the_game() {
        let root = std::env::temp_dir().join(format!("lince-app-{}", uuid::Uuid::new_v4()));
        let game = root.join("Game");
        let program = game.join("Binaries/Win64/Game.exe");
        std::fs::create_dir_all(program.parent().unwrap()).unwrap();
        std::fs::create_dir_all(game.join("Engine/steam_settings")).unwrap();
        assert_eq!(local_app(&program), None);
        std::fs::write(game.join("steam_appid.txt"), "480").unwrap();
        assert_eq!(local_app(&program), None);
        std::fs::write(
            game.join("Engine/OnlineFix.ini"),
            "[Main]\nRealAppId=1145360\nFakeAppId=480\n",
        )
        .unwrap();
        assert_eq!(local_app(&program), Some(1145360));
        std::fs::remove_dir_all(&root).unwrap();
        // Installed by Steam itself.
        let program = root.join("steamapps/common/Hades/x64/Hades.exe");
        std::fs::create_dir_all(program.parent().unwrap()).unwrap();
        std::fs::write(
            root.join("steamapps/appmanifest_7.acf"),
            "\"AppState\"\n{\n\t\"installdir\"\t\t\"Other\"\n}",
        )
        .unwrap();
        std::fs::write(
            root.join("steamapps/appmanifest_9.acf"),
            "\"AppState\"\n{\n\t\"installdir\"\t\t\"Hades\"\n}",
        )
        .unwrap();
        assert_eq!(local_app(&program), Some(9));
        std::fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn only_the_same_name_is_the_same_game() {
        let found = serde_json::json!({"items": [
            {"type": "app", "name": "Hades II", "id": 2},
            {"type": "sub", "name": "Hades", "id": 3},
            {"type": "app", "name": "Hades™", "id": 1},
        ]});
        assert_eq!(named(&found, "HADES", 2020), Some(1));
        assert_eq!(named(&found, "Hade", 2020), None);
        assert_eq!(named(&found, "", 2020), None);
        let found = serde_json::json!({"items": [
            {"type": "app", "name": "Resident Evil 4", "id": 1},
            {"type": "app", "name": "Resident Evil 4 (2005)", "id": 2},
            {"type": "app", "name": "Grand Theft Auto V Enhanced", "id": 3},
            {"type": "app", "name": "Grand Theft Auto V Soundtrack", "id": 4},
        ]});
        assert_eq!(named(&found, "Resident Evil 4", 2005), Some(2));
        assert_eq!(named(&found, "Resident Evil 4 (2023)", 2023), Some(1));
        assert_eq!(named(&found, "Grand Theft Auto V", 2015), Some(3));
    }
    #[test]
    fn lists_what_steam_publishes() {
        let body = serde_json::json!({"response": {"achievements": [{
            "internal_name": "ACH_One", "localized_name": "Primeira", "localized_desc": "",
            "icon": "a.jpg", "icon_gray": "b.jpg", "hidden": true, "player_percent_unlocked": "12.5"
        }]}});
        let listed = list(7, &body);
        assert_eq!(listed[0].name, "ach_one");
        let a = &listed[0].achievement;
        assert_eq!(
            (a.title.as_str(), a.rarity, a.kind.as_str()),
            ("Primeira", 12.5, "hidden")
        );
        assert_eq!(a.badge_url, format!("{ICONS}/7/a.jpg"));
        assert!(list(7, &serde_json::json!({"response": {}})).is_empty());
    }
    /// Asks Steam itself: `cargo test steam_answers -- --ignored`.
    #[test]
    #[ignore]
    fn steam_answers() {
        let app = named(
            &get(SEARCH, &[("term", "Hades"), ("cc", "US"), ("l", "english")]).unwrap(),
            "Hades",
            2020,
        )
        .unwrap();
        assert_eq!(app, 1145360);
        let body = get(SCHEMA, &[("appid", "1145360"), ("language", "brazilian")]).unwrap();
        let listed = list(app, &body);
        println!("{} {:#}", listed.len(), body["response"]["achievements"][0]);
        assert!(
            listed.len() > 40
                && listed
                    .iter()
                    .all(|a| a.name.len() > 1 && a.achievement.rarity > 0.0)
        );
        println!(
            "{} {}",
            listed[0].achievement.title, listed[0].achievement.badge_url
        );
    }
}
