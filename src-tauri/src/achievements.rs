//! RetroAchievements: signing in, the achievement list on the game page, and
//! the settings the runtime needs to award achievements while a game runs.
//! Only the account token is kept, in the Windows credential vault; the
//! password is sent once to sign in and never stored.
use crate::database::{error, Database, Result};
use md5::{Digest, Md5};
use serde::Serialize;
use std::{
    io::Read,
    path::{Path, PathBuf},
    time::Duration,
};
use tauri::{Emitter, Manager};

const SERVER: &str = "https://retroachievements.org/dorequest.php";
const MEDIA: &str = "https://media.retroachievements.org";
/// rcheevos hashes at most this much of a file; larger files are truncated.
const MAX_HASHED: u64 = 64 * 1024 * 1024;
/// RetroAchievements' "core" set; 5 marks unofficial achievements.
const CORE_SET: u64 = 3;
const SIGNED_OUT: &str = "Sua sessão do RetroAchievements expirou. Entre de novo em Configurações.";

#[derive(serde::Deserialize, Serialize)]
struct Credentials {
    username: String,
    token: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Account {
    username: String,
    avatar_url: String,
    score: u64,
    softcore_score: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase", tag = "state")]
pub enum GameAchievements {
    SignedOut,
    /// The game runs outside Lince's runtime (PS3), which has no achievements.
    Unsupported,
    /// Not identified yet: the runtime names the set the first time it plays.
    Unknown,
    NoSet,
    Ready(AchievementSet),
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AchievementSet {
    /// "retro" for RetroAchievements, "steam" for PC games.
    pub source: &'static str,
    pub game_id: u64,
    pub title: String,
    pub icon_url: String,
    pub hardcore: bool,
    pub achievements: Vec<Achievement>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Achievement {
    pub id: u64,
    pub title: String,
    pub description: String,
    pub points: u64,
    pub badge_url: String,
    pub locked_badge_url: String,
    /// Percent of players who unlocked it.
    pub rarity: f64,
    pub rarity_hardcore: f64,
    /// "progression", "win_condition", "missable" or empty.
    pub kind: String,
    pub unlocked: bool,
    pub unlocked_hardcore: bool,
}

#[derive(Debug, PartialEq)]
enum Failure {
    /// The token expired or the password changed.
    SignedOut,
    Message(String),
}
impl From<Failure> for String {
    fn from(failure: Failure) -> Self {
        match failure {
            Failure::SignedOut => SIGNED_OUT.into(),
            Failure::Message(message) => message,
        }
    }
}

fn request(params: &[(&str, &str)]) -> std::result::Result<serde_json::Value, Failure> {
    let unreachable = || {
        Failure::Message(
            "Não foi possível falar com o RetroAchievements. Confira sua conexão.".into(),
        )
    };
    let response = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(20))
        .user_agent(concat!("Lince/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|_| unreachable())?
        .post(SERVER)
        .form(params)
        .send()
        .map_err(|_| unreachable())?;
    let body: serde_json::Value = response.json().map_err(|_| unreachable())?;
    if body["Success"].as_bool() == Some(true) {
        return Ok(body);
    }
    if matches!(
        body["Code"].as_str(),
        Some("invalid_credentials" | "expired_token")
    ) {
        return Err(Failure::SignedOut);
    }
    Err(Failure::Message(
        body["Error"]
            .as_str()
            .filter(|message| !message.is_empty())
            .unwrap_or("O RetroAchievements recusou o pedido. Tente de novo mais tarde.")
            .into(),
    ))
}

/// Usernames and tokens are letters and digits; anything else never reaches
/// the runtime's config file, where a quote could add settings of its own.
fn plain(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 64
        && value
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_')
}

fn credentials() -> Option<Credentials> {
    let saved: Credentials = serde_json::from_str(&vault::read()?).ok()?;
    (plain(&saved.username) && plain(&saved.token)).then_some(saved)
}

fn account(body: &serde_json::Value) -> Account {
    let username = body["User"].as_str().unwrap_or_default().to_string();
    Account {
        avatar_url: body["AvatarUrl"]
            .as_str()
            .map(String::from)
            .unwrap_or_else(|| format!("{MEDIA}/UserPic/{username}.png")),
        score: body["Score"].as_u64().unwrap_or(0),
        softcore_score: body["SoftcoreScore"].as_u64().unwrap_or(0),
        username,
    }
}

fn sign_in(params: &[(&str, &str)]) -> std::result::Result<Account, Failure> {
    let body = request(params)?;
    let token = body["Token"].as_str().unwrap_or_default();
    let account = account(&body);
    if !plain(&account.username) || !plain(token) {
        return Err(Failure::Message(
            "O RetroAchievements respondeu sem uma sessão válida.".into(),
        ));
    }
    let saved = serde_json::to_string(&Credentials {
        username: account.username.clone(),
        token: token.into(),
    })
    .map_err(|e| Failure::Message(error(e)))?;
    vault::write(&saved).map_err(Failure::Message)?;
    Ok(account)
}

/// The signed-in account with its current points, or None while signed out.
#[tauri::command]
pub async fn achievements_account(app: tauri::AppHandle) -> Result<Option<Account>> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(saved) = credentials() else {
            return Ok(None);
        };
        match sign_in(&[("r", "login2"), ("u", &saved.username), ("t", &saved.token)]) {
            Ok(account) => {
                share(&app, Some(account.clone()));
                Ok(Some(account))
            }
            Err(Failure::SignedOut) => {
                vault::clear();
                unshare();
                Ok(None)
            }
            Err(failure) => Err(failure.into()),
        }
    })
    .await
    .map_err(error)?
}

#[tauri::command]
pub async fn achievements_sign_in(
    app: tauri::AppHandle,
    username: String,
    password: String,
) -> Result<Account> {
    let username = username.trim().to_string();
    if !plain(&username) || password.is_empty() {
        return Err("Digite seu usuário e sua senha do RetroAchievements.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let account = sign_in(&[("r", "login2"), ("u", &username), ("p", &password)])
            .map_err(|failure| match failure {
                Failure::SignedOut => "Usuário ou senha incorretos.".to_string(),
                Failure::Message(message) => message,
            })?;
        share(&app, Some(account.clone()));
        Ok(account)
    })
    .await
    .map_err(error)?
}

#[tauri::command]
pub fn achievements_sign_out() {
    vault::clear();
    unshare();
}

/// The account last read from RetroAchievements and when the profile last
/// got the summary: browsing game pages sends it at most once a minute.
static SHARED: std::sync::Mutex<(Option<Account>, Option<std::time::Instant>)> =
    std::sync::Mutex::new((None, None));

/// Sends the player's RetroAchievements summary to their Lince profile, in
/// the background. With no fresh account it reuses the last one read, or
/// reads it once. Does nothing while signed out of the Lince account.
fn share(app: &tauri::AppHandle, fresh: Option<Account>) {
    let app = app.clone();
    std::thread::spawn(move || {
        let account = {
            let Ok(mut shared) = SHARED.lock() else { return };
            let forced = fresh.is_some();
            if let Some(account) = fresh {
                shared.0 = Some(account);
            }
            if !forced
                && shared
                    .1
                    .is_some_and(|at| at.elapsed() < Duration::from_secs(60))
            {
                return;
            }
            shared.1 = Some(std::time::Instant::now());
            shared.0.clone()
        };
        let account = match account {
            Some(account) => account,
            None => {
                let Some(saved) = credentials() else { return };
                match sign_in(&[("r", "login2"), ("u", &saved.username), ("t", &saved.token)]) {
                    Ok(account) => {
                        if let Ok(mut shared) = SHARED.lock() {
                            shared.0 = Some(account.clone());
                        }
                        account
                    }
                    Err(_) => return,
                }
            }
        };
        match summary(&app.state::<Database>(), &account) {
            Ok(summary) => crate::account::share_achievements(Some(summary)),
            Err(message) => log::warn!("Could not build the achievement summary: {message}"),
        }
    });
}

/// Signed out of RetroAchievements: the profile stops showing the summary.
fn unshare() {
    if let Ok(mut shared) = SHARED.lock() {
        *shared = (None, None);
    }
    crate::account::share_achievements(None);
}

/// How many games the profile lists; the account server accepts no more.
const PROFILE_GAMES: usize = 12;

/// What the profile shows: the RetroAchievements account and the games with
/// the most recent progress, started ones first.
fn summary(db: &Database, account: &Account) -> Result<serde_json::Value> {
    let conn = db.read()?;
    let mut statement = conn
        .prepare(
            "SELECT p.game_id,p.title,p.icon_url,p.total,p.unlocked,p.unlocked_hardcore,p.points,p.earned_points
             FROM achievement_progress p JOIN achievement_games a
               ON a.library_item_id=p.library_item_id AND a.game_id=p.game_id
             WHERE p.username=?1 AND p.total>0
             ORDER BY p.unlocked>0 DESC, p.updated_at DESC",
        )
        .map_err(error)?;
    let rows = statement
        .query_map([&account.username], |r| {
            Ok((
                r.get::<_, u64>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
                r.get::<_, u64>(3)?,
                r.get::<_, u64>(4)?,
                r.get::<_, u64>(5)?,
                r.get::<_, u64>(6)?,
                r.get::<_, u64>(7)?,
            ))
        })
        .map_err(error)?
        .filter_map(|row| row.ok());
    let mut seen = std::collections::HashSet::new();
    let games: Vec<_> = rows
        .filter(|row| seen.insert(row.0))
        .take(PROFILE_GAMES)
        .map(|(game_id, title, icon, total, unlocked, hardcore, points, earned)| {
            let unlocked = unlocked.min(total);
            serde_json::json!({
                "gameId": game_id,
                "title": title.chars().take(120).collect::<String>(),
                "iconUrl": if profile_icon(&icon) { icon } else { String::new() },
                "total": total,
                "unlocked": unlocked,
                "unlockedHardcore": hardcore.min(unlocked),
                "points": points,
                "earnedPoints": earned.min(points),
            })
        })
        .collect();
    Ok(serde_json::json!({
        "account": {
            "username": account.username,
            "score": account.score,
            "softcoreScore": account.softcore_score,
        },
        "games": games,
    }))
}

/// Only RetroAchievements' own game icons go on the public profile.
fn profile_icon(url: &str) -> bool {
    url.strip_prefix(MEDIA)
        .and_then(|rest| rest.strip_prefix("/Images/"))
        .and_then(|rest| rest.strip_suffix(".png"))
        .is_some_and(|id| !id.is_empty() && id.len() <= 12 && id.bytes().all(|b| b.is_ascii_digit()))
}

/// Hardcore is the player's choice in Settings; it is off until turned on.
pub fn hardcore_enabled(conn: &rusqlite::Connection) -> bool {
    conn.query_row("SELECT value FROM settings WHERE key='app'", [], |r| {
        r.get::<_, String>(0)
    })
    .ok()
    .and_then(|value| serde_json::from_str::<serde_json::Value>(&value).ok())
    .is_some_and(|settings| settings["achievementsHardcore"] == true)
}

#[tauri::command]
pub async fn game_achievements(app: tauri::AppHandle, id: String) -> Result<GameAchievements> {
    tauri::async_runtime::spawn_blocking(move || {
        if is_pc(&app.state::<Database>(), &id)? {
            let Some(set) = crate::pc_achievements::read_set(&app, &id)? else {
                return Ok(GameAchievements::NoSet);
            };
            if let Err(message) = save_progress(&app.state::<Database>(), &id, PC, &set) {
                log::warn!("Could not save the achievement progress: {message}");
            }
            return Ok(GameAchievements::Ready(set));
        }
        let Some(saved) = credentials() else {
            return Ok(GameAchievements::SignedOut);
        };
        let db = app.state::<Database>();
        let (platform, path, known, hardcore) = {
            let conn = db.read()?;
            let (platform, path): (String, String) = conn
                .query_row(
                    "SELECT platform_id,source_path FROM library_items WHERE id=?1",
                    [&id],
                    |r| Ok((r.get(0)?, r.get(1)?)),
                )
                .map_err(|_| "Este jogo não está mais na sua biblioteca.".to_string())?;
            let known: Option<u64> = conn
                .query_row(
                    "SELECT game_id FROM achievement_games WHERE library_item_id=?1",
                    [&id],
                    |r| r.get(0),
                )
                .ok();
            (platform, path, known, hardcore_enabled(&conn))
        };
        if crate::launcher::core_name(&platform).is_none() {
            return Ok(GameAchievements::Unsupported);
        }
        let game = match known {
            Some(game) => game,
            None => {
                let Some(hash) = hash(&platform, Path::new(&path)) else {
                    return Ok(GameAchievements::Unknown);
                };
                let game = request(&[("r", "gameid"), ("m", &hash)]).map_err(String::from)?
                    ["GameID"]
                    .as_u64()
                    .unwrap_or(0);
                remember(&db, &id, game)?;
                game
            }
        };
        if game == 0 {
            return Ok(GameAchievements::NoSet);
        }
        let result = (|| {
            let game_id = game.to_string();
            let signed = |api: &'static str, extra: Option<(&'static str, &'static str)>| {
                let mut params = vec![
                    ("r", api),
                    ("u", saved.username.as_str()),
                    ("t", saved.token.as_str()),
                    ("g", game_id.as_str()),
                ];
                params.extend(extra);
                request(&params)
            };
            let patch = signed("patch", None)?;
            let softcore = signed("unlocks", Some(("h", "0")))?;
            let unlocked_hardcore = signed("unlocks", Some(("h", "1")))?;
            Ok(set(game, hardcore, &patch, &softcore, &unlocked_hardcore))
        })();
        match result {
            Ok(set) if set.achievements.is_empty() => Ok(GameAchievements::NoSet),
            Ok(set) => {
                if let Err(message) = save_progress(&db, &id, &saved.username, &set) {
                    log::warn!("Could not save the achievement progress: {message}");
                }
                share(&app, None);
                Ok(GameAchievements::Ready(set))
            }
            Err(Failure::SignedOut) => {
                vault::clear();
                unshare();
                Ok(GameAchievements::SignedOut)
            }
            Err(failure) => Err(failure.into()),
        }
    })
    .await
    .map_err(error)?
}

/// Whose progress a PC game's is. No RetroAchievements name has a space, so
/// it never mixes with an account's, nor goes to the profile.
const PC: &str = "this computer";

fn is_pc(db: &Database, id: &str) -> Result<bool> {
    Ok(db
        .read()?
        .query_row("SELECT platform_id='pc' FROM library_items WHERE id=?1", [id], |r| r.get(0))
        .unwrap_or(false))
}

fn ids(body: &serde_json::Value) -> std::collections::HashSet<u64> {
    body["UserUnlocks"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|id| id.as_u64())
        .collect()
}

fn set(
    game_id: u64,
    hardcore: bool,
    patch: &serde_json::Value,
    softcore: &serde_json::Value,
    unlocked_hardcore: &serde_json::Value,
) -> AchievementSet {
    let data = &patch["PatchData"];
    let unlocked_hardcore = ids(unlocked_hardcore);
    // A hardcore unlock counts in softcore too.
    let unlocked: std::collections::HashSet<u64> =
        ids(softcore).union(&unlocked_hardcore).copied().collect();
    let text = |value: &serde_json::Value| value.as_str().unwrap_or_default().to_string();
    let achievements = data["Achievements"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|a| a["Flags"].as_u64() == Some(CORE_SET))
        .filter_map(|a| {
            let id = a["ID"].as_u64()?;
            let badge = text(&a["BadgeName"]);
            let url = |field: &str, suffix: &str| {
                a[field]
                    .as_str()
                    .filter(|url| url.starts_with("https://"))
                    .map(String::from)
                    .unwrap_or_else(|| format!("{MEDIA}/Badge/{badge}{suffix}.png"))
            };
            Some(Achievement {
                id,
                title: text(&a["Title"]),
                description: text(&a["Description"]),
                points: a["Points"].as_u64().unwrap_or(0),
                badge_url: url("BadgeURL", ""),
                locked_badge_url: url("BadgeLockedURL", "_lock"),
                rarity: a["Rarity"].as_f64().unwrap_or(100.0),
                rarity_hardcore: a["RarityHardcore"].as_f64().unwrap_or(100.0),
                kind: text(&a["Type"]),
                unlocked: unlocked.contains(&id),
                unlocked_hardcore: unlocked_hardcore.contains(&id),
            })
        })
        .collect();
    AchievementSet {
        source: "retro",
        game_id,
        title: text(&data["Title"]),
        icon_url: data["ImageIconURL"]
            .as_str()
            .filter(|url| url.starts_with("https://"))
            .map(String::from)
            .unwrap_or_else(|| format!("{MEDIA}{}", text(&data["ImageIcon"]))),
        hardcore,
        achievements,
    }
}

fn save_progress(db: &Database, id: &str, username: &str, set: &AchievementSet) -> Result<()> {
    let count = |hardcore: bool| {
        set.achievements
            .iter()
            .filter(|a| if hardcore { a.unlocked_hardcore } else { a.unlocked })
            .count()
    };
    let points: u64 = set.achievements.iter().map(|a| a.points).sum();
    let earned: u64 = set
        .achievements
        .iter()
        .filter(|a| a.unlocked)
        .map(|a| a.points)
        .sum();
    db.0.lock()
        .map_err(error)?
        .execute(
            "INSERT OR REPLACE INTO achievement_progress(library_item_id,username,game_id,title,icon_url,total,unlocked,unlocked_hardcore,points,earned_points,updated_at) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)",
            rusqlite::params![
                id,
                username,
                set.game_id,
                set.title,
                set.icon_url,
                set.achievements.len(),
                count(false),
                count(true),
                points,
                earned,
                chrono::Utc::now().to_rfc3339()
            ],
        )
        .map_err(error)?;
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    title: String,
    icon_url: String,
    total: u64,
    unlocked: u64,
    unlocked_hardcore: u64,
    points: u64,
    earned_points: u64,
    updated_at: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverviewGame {
    library_item_id: String,
    game_id: u64,
    /// None until the set is read once with this account.
    progress: Option<Progress>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase", tag = "state")]
pub enum Overview {
    /// No account and no PC game either: nothing to list.
    SignedOut,
    #[serde(rename_all = "camelCase")]
    Ready {
        games: Vec<OverviewGame>,
        /// Entries never checked for a set whose files can be identified
        /// without playing them.
        unchecked: Vec<String>,
    },
}

/// Every library game with an achievement set and the progress last seen on
/// it. Reads only the local database: the page refreshes games one by one.
#[tauri::command]
pub fn achievements_overview(app: tauri::AppHandle) -> Result<Overview> {
    let saved = credentials();
    let db = app.state::<Database>();
    let conn = db.read()?;
    // PC games need no account, so they are listed without one.
    let pc_games: bool = conn
        .query_row("SELECT EXISTS(SELECT 1 FROM library_items WHERE platform_id='pc')", [], |r| r.get(0))
        .map_err(error)?;
    if saved.is_none() && !pc_games {
        return Ok(Overview::SignedOut);
    }
    let username = saved.as_ref().map_or("", |saved| saved.username.as_str());
    let mut statement = conn
        .prepare(
            "SELECT a.library_item_id,a.game_id,p.title,p.icon_url,p.total,p.unlocked,p.unlocked_hardcore,p.points,p.earned_points,p.updated_at
             FROM achievement_games a JOIN library_items l ON l.id=a.library_item_id
             LEFT JOIN achievement_progress p ON p.library_item_id=a.library_item_id AND p.username=CASE l.platform_id WHEN 'pc' THEN ?2 ELSE ?1 END AND p.game_id=a.game_id
             WHERE a.game_id>0 AND (?1<>'' OR l.platform_id='pc')",
        )
        .map_err(error)?;
    let games = statement
        .query_map([username, PC], |r| {
            let title: Option<String> = r.get(2)?;
            Ok(OverviewGame {
                library_item_id: r.get(0)?,
                game_id: r.get(1)?,
                progress: match title {
                    Some(title) => Some(Progress {
                        title,
                        icon_url: r.get(3)?,
                        total: r.get(4)?,
                        unlocked: r.get(5)?,
                        unlocked_hardcore: r.get(6)?,
                        points: r.get(7)?,
                        earned_points: r.get(8)?,
                        updated_at: r.get(9)?,
                    }),
                    None => None,
                },
            })
        })
        .map_err(error)?
        .collect::<rusqlite::Result<Vec<_>>>()
        .map_err(error)?;
    let mut statement = conn
        .prepare(
            "SELECT id,platform_id FROM library_items l WHERE installed=1 AND NOT EXISTS
             (SELECT 1 FROM achievement_games a WHERE a.library_item_id=l.id)",
        )
        .map_err(error)?;
    let unchecked = statement
        .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
        .map_err(error)?
        .filter_map(|row| row.ok())
        .filter(|(_, platform)| {
            platform == "pc"
                || saved.is_some() && hashable(platform) && crate::launcher::core_name(platform).is_some()
        })
        .map(|(id, _)| id)
        .collect();
    Ok(Overview::Ready { games, unchecked })
}

pub fn remember(db: &Database, id: &str, game: u64) -> Result<()> {
    db.0.lock()
        .map_err(error)?
        .execute(
            "INSERT INTO achievement_games(library_item_id,game_id,checked_at) VALUES(?1,?2,?3) ON CONFLICT(library_item_id) DO UPDATE SET game_id=excluded.game_id,checked_at=excluded.checked_at",
            rusqlite::params![id, game, chrono::Utc::now().to_rfc3339()],
        )
        .map_err(error)?;
    Ok(())
}

/// Consoles whose sets Lince finds from the file, before the first session.
fn hashable(platform: &str) -> bool {
    matches!(
        platform,
        "arcade" | "nes" | "snes" | "n64" | "gb" | "gbc" | "gba" | "sms" | "gg" | "genesis"
    )
}

/// RetroAchievements' hash for consoles whose files hash directly, so the
/// game page lists achievements before the first session. Disc-based
/// consoles and the DS are identified by the runtime when they first play.
fn hash(platform: &str, path: &Path) -> Option<String> {
    if platform == "arcade" {
        // Arcade sets are identified by their file name, not their contents.
        let name = path.file_stem()?.to_str()?;
        return Some(format!("{:x}", Md5::digest(name.as_bytes())));
    }
    if !hashable(platform) {
        return None;
    }
    let mut data = contents(path)?;
    match platform {
        "nes" if data.starts_with(b"NES\x1a") || data.starts_with(b"FDS\x1a") => {
            data.drain(..16);
        }
        "snes" if data.len() % 0x2000 == 512 => {
            data.drain(..512);
        }
        "n64" => match data.first()? {
            0x80 | 0xE8 | 0x22 => {}
            // v64: every pair of bytes swapped.
            0x37 => data.chunks_exact_mut(2).for_each(|pair| pair.swap(0, 1)),
            // n64: every 4 bytes reversed.
            0x40 => data.chunks_exact_mut(4).for_each(|word| word.reverse()),
            _ => return None,
        },
        _ => {}
    }
    Some(format!("{:x}", Md5::digest(&data)))
}

/// The file's bytes, or the first file inside a ZIP, as the runtime loads it.
fn contents(path: &Path) -> Option<Vec<u8>> {
    let mut data = Vec::new();
    let is_zip = path
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("zip"));
    if is_zip {
        let mut archive = zip::ZipArchive::new(std::fs::File::open(path).ok()?).ok()?;
        let index = (0..archive.len()).find(|&i| archive.by_index(i).is_ok_and(|f| f.is_file()))?;
        archive
            .by_index(index)
            .ok()?
            .take(MAX_HASHED)
            .read_to_end(&mut data)
            .ok()?;
    } else {
        std::fs::File::open(path)
            .ok()?
            .take(MAX_HASHED)
            .read_to_end(&mut data)
            .ok()?;
    }
    Some(data)
}

/// The runtime's settings for one session, in a file of their own so the
/// token is deleted as soon as the runtime has read it.
pub struct RuntimeConfig(PathBuf);
impl RuntimeConfig {
    pub fn path(&self) -> &Path {
        &self.0
    }
}
impl Drop for RuntimeConfig {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
}

/// None while signed out: the runtime then runs without achievements.
pub fn runtime_config(data: &Path, hardcore: bool) -> Result<Option<RuntimeConfig>> {
    let Some(saved) = credentials() else {
        return Ok(None);
    };
    let directory = data.join("runtime-config");
    std::fs::create_dir_all(&directory).map_err(error)?;
    let path = directory.join(format!("achievements-{}.cfg", uuid::Uuid::new_v4()));
    std::fs::write(&path, settings(&saved, hardcore)).map_err(error)?;
    Ok(Some(RuntimeConfig(path)))
}

fn settings(saved: &Credentials, hardcore: bool) -> String {
    format!(
        "cheevos_enable = \"true\"\n\
         cheevos_username = \"{}\"\n\
         cheevos_token = \"{}\"\n\
         cheevos_password = \"\"\n\
         cheevos_hardcore_mode_enable = \"{hardcore}\"\n\
         cheevos_test_unofficial = \"false\"\n\
         cheevos_richpresence_enable = \"true\"\n\
         cheevos_badges_enable = \"false\"\n\
         cheevos_auto_screenshot = \"false\"\n\
         cheevos_visibility_account = \"false\"\n\
         cheevos_visibility_unlock = \"false\"\n",
        saved.username, saved.token
    )
}

/// One unlock as the runtime reported it, for the notice over the game.
#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LiveUnlock {
    pub library_item_id: String,
    pub achievement_id: u64,
    pub points: u64,
    pub hardcore: bool,
}

/// Reads the session log while the game runs, so each unlock is shown the
/// moment it happens instead of when the game closes.
pub struct LiveUnlocks {
    log: PathBuf,
    library_item_id: String,
    read: u64,
    partial: String,
}

impl LiveUnlocks {
    pub fn new(log: &Path, library_item_id: &str) -> Self {
        Self {
            log: log.to_path_buf(),
            library_item_id: library_item_id.into(),
            read: 0,
            partial: String::new(),
        }
    }

    /// The unlocks written since the last call.
    pub fn poll(&mut self) -> Vec<LiveUnlock> {
        use std::io::{Seek, SeekFrom};
        let Ok(mut file) = std::fs::File::open(&self.log) else {
            return Vec::new();
        };
        let length = file.metadata().map(|m| m.len()).unwrap_or(0);
        if length < self.read {
            // The runtime started the log again.
            self.read = 0;
            self.partial.clear();
        }
        if length == self.read || file.seek(SeekFrom::Start(self.read)).is_err() {
            return Vec::new();
        }
        let mut bytes = Vec::new();
        if file.read_to_end(&mut bytes).is_err() {
            return Vec::new();
        }
        self.read += bytes.len() as u64;
        self.partial.push_str(&String::from_utf8_lossy(&bytes));
        // A line still being written waits for the next call.
        let complete = self.partial.rfind('\n').map_or(0, |end| end + 1);
        let text: String = self.partial.drain(..complete).collect();
        text.lines()
            .filter_map(|line| unlock_line(line, &self.library_item_id))
            .collect()
    }
}

fn unlock_line(line: &str, library_item_id: &str) -> Option<LiveUnlock> {
    let rest = line.split("[Lince] Achievement unlocked: ").nth(1)?;
    let mut fields = rest.split_whitespace();
    Some(LiveUnlock {
        library_item_id: library_item_id.into(),
        achievement_id: fields.next()?.parse().ok()?,
        points: fields.next().and_then(|p| p.parse().ok()).unwrap_or(0),
        hardcore: fields.next() == Some("1"),
    })
}

#[derive(Debug, Default, PartialEq)]
struct Report {
    /// Some(0) when the runtime found no set for the file.
    game: Option<u64>,
    unlocked: usize,
    points: u64,
    signed_out: bool,
}

/// What the runtime wrote about achievements during a session.
fn report(log: &str) -> Report {
    let mut report = Report::default();
    for line in log.lines() {
        if let Some(rest) = line.split("[Lince] Achievements game: ").nth(1) {
            report.game = rest
                .split_whitespace()
                .next()
                .and_then(|id| id.parse().ok());
        } else if let Some(rest) = line.split("[Lince] Achievement unlocked: ").nth(1) {
            report.unlocked += 1;
            report.points += rest
                .split_whitespace()
                .nth(1)
                .and_then(|points| points.parse::<u64>().ok())
                .unwrap_or(0);
        } else if let Some(rest) = line.split("[Lince] Achievements login failed: ").nth(1) {
            // rcheevos: RC_INVALID_CREDENTIALS and RC_EXPIRED_TOKEN.
            report.signed_out |= matches!(rest.trim(), "-34" | "-35");
        }
    }
    report
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Unlocked {
    library_item_id: String,
    title: String,
    count: usize,
    points: u64,
}

/// After a session: remembers which set the game loaded and tells the
/// interface what was unlocked. A modified version can match another set,
/// so only the original file updates the library entry.
pub fn finish_session(app: &tauri::AppHandle, id: &str, title: &str, original: bool, log: &Path) {
    let Ok(log) = std::fs::read(log) else { return };
    let report = report(&String::from_utf8_lossy(&log));
    if report.signed_out {
        vault::clear();
        unshare();
        let _ = app.emit("achievements-signed-out", ());
    }
    if let (Some(game), true) = (report.game, original) {
        if let Err(message) = remember(&app.state::<Database>(), id, game) {
            log::warn!("Could not remember the achievement set: {message}");
        }
        // A disc game's set is known only once the runtime has read the disc:
        // the game page asked before and was told to wait for this session.
        if report.unlocked == 0 {
            let _ = app.emit("achievements-identified", id);
        }
    }
    announce_session(app, id, title, report.unlocked, report.points);
}

/// Tells the interface what a session unlocked, if anything.
pub fn announce_session(app: &tauri::AppHandle, id: &str, title: &str, count: usize, points: u64) {
    if count == 0 {
        return;
    }
    // The saved progress is behind now; the page reads the set again.
    if let Ok(conn) = app.state::<Database>().0.lock() {
        let _ = conn.execute(
            "DELETE FROM achievement_progress WHERE library_item_id=?1",
            [id],
        );
    }
    let _ = app.emit(
        "achievements-unlocked",
        Unlocked {
            library_item_id: id.into(),
            title: title.into(),
            count,
            points,
        },
    );
}

#[cfg(windows)]
mod vault {
    use crate::database::Result;
    use windows_sys::Win32::{
        Foundation::{GetLastError, ERROR_NOT_FOUND},
        Security::Credentials::{
            CredDeleteW, CredFree, CredReadW, CredWriteW, CREDENTIALW, CRED_PERSIST_LOCAL_MACHINE,
            CRED_TYPE_GENERIC,
        },
    };
    // Keeps its OpenRetro name so the saved session survives the rename.
    const TARGET: &str = "OpenRetro/RetroAchievements/v1";
    fn wide(value: &str) -> Vec<u16> {
        value.encode_utf16().chain(Some(0)).collect()
    }
    pub fn read() -> Option<String> {
        let target = wide(TARGET);
        let mut credential = std::ptr::null_mut();
        if unsafe { CredReadW(target.as_ptr(), CRED_TYPE_GENERIC, 0, &mut credential) } == 0 {
            return None;
        }
        let value = unsafe { &*credential };
        let saved = (!value.CredentialBlob.is_null()).then(|| {
            let bytes = unsafe {
                std::slice::from_raw_parts(value.CredentialBlob, value.CredentialBlobSize as usize)
            };
            String::from_utf8(bytes.to_vec()).ok()
        });
        unsafe { CredFree(credential.cast()) };
        saved.flatten()
    }
    pub fn write(value: &str) -> Result<()> {
        let mut target = wide(TARGET);
        let mut username = wide("OpenRetro");
        let credential = CREDENTIALW {
            Type: CRED_TYPE_GENERIC,
            TargetName: target.as_mut_ptr(),
            CredentialBlobSize: value.len() as u32,
            CredentialBlob: value.as_ptr() as *mut u8,
            Persist: CRED_PERSIST_LOCAL_MACHINE,
            UserName: username.as_mut_ptr(),
            ..Default::default()
        };
        if unsafe { CredWriteW(&credential, 0) } == 0 {
            return Err(
                "Não foi possível guardar a sessão do RetroAchievements no Windows.".into(),
            );
        }
        Ok(())
    }
    pub fn clear() {
        let target = wide(TARGET);
        if unsafe { CredDeleteW(target.as_ptr(), CRED_TYPE_GENERIC, 0) } == 0
            && unsafe { GetLastError() } != ERROR_NOT_FOUND
        {
            log::warn!("Could not remove the RetroAchievements session from the vault");
        }
    }
}
/// The desktop's Secret Service (GNOME Keyring, KWallet) keeps the session.
#[cfg(target_os = "linux")]
mod vault {
    // Keeps its OpenRetro name so the saved session survives the rename.
    const SERVICE: &str = "OpenRetro/RetroAchievements/v1";
    fn entry() -> Option<keyring::Entry> {
        keyring::Entry::new(SERVICE, "OpenRetro").ok()
    }
    pub fn read() -> Option<String> {
        entry()?.get_password().ok().filter(|saved| !saved.is_empty())
    }
    pub fn write(session: &str) -> crate::database::Result<()> {
        entry()
            .and_then(|entry| entry.set_password(session).ok())
            .ok_or_else(|| {
                "Não foi possível guardar a sessão do RetroAchievements no chaveiro do sistema."
                    .to_string()
            })
    }
    pub fn clear() {
        if let Some(entry) = entry() {
            match entry.delete_credential() {
                Ok(()) | Err(keyring::Error::NoEntry) => {}
                Err(_) => log::warn!("Could not remove the RetroAchievements session from the vault"),
            }
        }
    }
}
#[cfg(not(any(windows, target_os = "linux")))]
mod vault {
    pub fn read() -> Option<String> {
        None
    }
    pub fn write(_: &str) -> crate::database::Result<()> {
        Err("O RetroAchievements só funciona no Windows por enquanto.".into())
    }
    pub fn clear() {}
}

#[cfg(test)]
mod tests {
    use super::*;

    fn file(name: &str, bytes: &[u8]) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("lince-ra-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join(name);
        std::fs::write(&path, bytes).unwrap();
        path
    }
    fn md5(bytes: &[u8]) -> String {
        format!("{:x}", Md5::digest(bytes))
    }

    #[test]
    fn hashes_skip_copier_headers_like_rcheevos() {
        let rom: Vec<u8> = (0..0x4000u32).map(|i| i as u8).collect();
        let mut nes = b"NES\x1a".to_vec();
        nes.extend([0; 12]);
        nes.extend(&rom);
        assert_eq!(hash("nes", &file("game.nes", &nes)), Some(md5(&rom)));
        let mut snes = vec![0; 512];
        snes.extend(&rom);
        assert_eq!(hash("snes", &file("game.sfc", &snes)), Some(md5(&rom)));
        assert_eq!(hash("snes", &file("game.sfc", &rom)), Some(md5(&rom)));
        assert_eq!(hash("gba", &file("game.gba", &rom)), Some(md5(&rom)));
    }

    #[test]
    fn n64_hashes_in_big_endian_order() {
        let z64 = [0x80, 0x37, 0x12, 0x40, 1, 2, 3, 4];
        let v64 = [0x37, 0x80, 0x40, 0x12, 2, 1, 4, 3];
        let n64 = [0x40, 0x12, 0x37, 0x80, 4, 3, 2, 1];
        let expected = Some(md5(&z64));
        assert_eq!(hash("n64", &file("a.z64", &z64)), expected);
        assert_eq!(hash("n64", &file("a.v64", &v64)), expected);
        assert_eq!(hash("n64", &file("a.n64", &n64)), expected);
        assert_eq!(hash("n64", &file("a.n64", &[1, 2, 3, 4])), None);
    }

    #[test]
    fn arcade_hashes_the_set_name_and_zips_hash_their_rom() {
        assert_eq!(
            hash("arcade", Path::new("C:/games/sf2.zip")),
            Some(md5(b"sf2"))
        );
        let path = file("game.zip", b"");
        let mut zip = zip::ZipWriter::new(std::fs::File::create(&path).unwrap());
        zip.start_file::<_, ()>("Game.gb", Default::default())
            .unwrap();
        std::io::Write::write_all(&mut zip, b"cartridge").unwrap();
        zip.finish().unwrap();
        assert_eq!(hash("gb", &path), Some(md5(b"cartridge")));
        assert_eq!(hash("psx", &path), None);
    }

    #[test]
    fn session_log_reports_the_set_unlocks_and_expired_sign_in() {
        let log = "[INFO] [Lince] Achievements game: 1446 0\n\
                   [INFO] [Lince] Achievement unlocked: 9 10 0\n\
                   [INFO] noise\n\
                   [INFO] [Lince] Achievement unlocked: 12 25 0\n";
        assert_eq!(
            report(log),
            Report {
                game: Some(1446),
                unlocked: 2,
                points: 35,
                signed_out: false
            }
        );
        let log = "[INFO] [Lince] Achievements login failed: -35\n";
        assert!(report(log).signed_out);
        let log = "[INFO] [Lince] Achievements login failed: -1\n\
                   [INFO] [Lince] Achievements game: 0\n";
        assert_eq!(
            report(log),
            Report {
                game: Some(0),
                ..Default::default()
            }
        );
    }

    #[test]
    fn only_plain_names_reach_the_runtime_config() {
        assert!(plain("Kauan_13"));
        assert!(!plain("a\"\ncheevos_enable"));
        assert!(!plain(""));
        let config = settings(
            &Credentials {
                username: "player".into(),
                token: "abc123".into(),
            },
            true,
        );
        assert!(config.contains("cheevos_token = \"abc123\""));
        assert!(config.contains("cheevos_hardcore_mode_enable = \"true\""));
    }

    #[test]
    fn profile_takes_only_retroachievements_game_icons() {
        assert!(profile_icon(&format!("{MEDIA}/Images/085573.png")));
        assert!(!profile_icon(&format!("{MEDIA}/Images/../x.png")));
        assert!(!profile_icon(&format!("{MEDIA}/UserPic/me.png")));
        assert!(!profile_icon("https://evil.test/Images/1.png"));
        assert!(!profile_icon(""));
    }

    #[test]
    fn live_unlocks_read_only_new_complete_lines() {
        let path = file("runtime.log", b"[INFO] start\n[INFO] [Lince] Achievement unlocked: 12 5 0\n[INFO] [Lince] Achievement unl");
        let mut live = LiveUnlocks::new(&path, "item");
        let first = live.poll();
        assert_eq!(first.len(), 1);
        assert_eq!((first[0].achievement_id, first[0].points, first[0].hardcore), (12, 5, false));
        assert!(live.poll().is_empty());
        let mut log = std::fs::OpenOptions::new().append(true).open(&path).unwrap();
        std::io::Write::write_all(&mut log, b"ocked: 40 25 1\n").unwrap();
        let second = live.poll();
        assert_eq!(second.len(), 1);
        assert_eq!((second[0].achievement_id, second[0].points, second[0].hardcore), (40, 25, true));
        assert_eq!(second[0].library_item_id, "item");
    }

    #[test]
    fn set_keeps_core_achievements_and_merges_unlocks() {
        let patch = serde_json::json!({"PatchData": {"Title": "Game", "ImageIcon": "/Images/1.png",
        "Achievements": [
            {"ID": 1, "Title": "A", "Flags": 3, "Points": 5, "BadgeName": "100"},
            {"ID": 2, "Title": "B", "Flags": 3, "Points": 10, "BadgeName": "200"},
            {"ID": 3, "Title": "Unofficial", "Flags": 5}
        ]}});
        let set = set(
            7,
            false,
            &patch,
            &serde_json::json!({"UserUnlocks": [1]}),
            &serde_json::json!({"UserUnlocks": [2]}),
        );
        assert_eq!(set.achievements.len(), 2);
        assert!(set.achievements[0].unlocked && !set.achievements[0].unlocked_hardcore);
        assert!(set.achievements[1].unlocked && set.achievements[1].unlocked_hardcore);
        assert_eq!(
            set.achievements[0].locked_badge_url,
            format!("{MEDIA}/Badge/100_lock.png")
        );
        assert_eq!(set.icon_url, format!("{MEDIA}/Images/1.png"));
    }
}
