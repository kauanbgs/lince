use super::matching::{before_subtitle, core, Key, Titles};
use crate::database::{error, Database, Result};
use rusqlite::params;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::{HashMap, HashSet},
    io::Read,
    sync::{Arc, Mutex},
    time::Duration,
};
use tauri::{Manager, State};

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceEntry {
    pub title: String,
    pub uris: Vec<String>,
    #[serde(default)]
    pub upload_date: String,
    #[serde(default)]
    pub file_size: String,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct SourceDocument {
    pub name: String,
    pub downloads: Vec<SourceEntry>,
}
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceSummary {
    pub id: String,
    pub name: String,
    pub url: Option<String>,
    pub enabled: bool,
    pub updated_at: String,
    pub game_count: usize,
}
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceMatch {
    pub id: String,
    pub source_id: String,
    pub source_name: String,
    #[serde(flatten)]
    pub entry: SourceEntry,
}
/// Enabled sources parsed once and kept in memory. Parsing every source JSON
/// on each catalog page made availability checks take seconds; the index is
/// rebuilt only after a source is saved, toggled or removed.
#[derive(Default)]
pub struct SourceIndex(Mutex<Option<Arc<Index>>>, Mutex<Option<Arc<Titles>>>);
pub struct Index {
    entries: Vec<SourceMatch>,
    /// Entry titles, aligned with `entries`.
    keys: Vec<Key>,
    /// Entries by the game name their title starts with.
    cores: HashMap<String, Vec<usize>>,
}
/// The names a game may be released under.
struct Wanted {
    /// A release holding this whole title matches.
    title: Key,
    /// A release called exactly this matches.
    names: Vec<String>,
    /// All of the game's names in full, which are not another game's.
    own: HashSet<String>,
}
impl Wanted {
    fn new(title: &str, aliases: &[String]) -> Self {
        let mut names: Vec<String> = std::iter::once(title)
            .chain(aliases.iter().map(String::as_str))
            .map(core)
            .filter(|name| !name.is_empty())
            .collect();
        names.sort();
        names.dedup();
        let own = aliases.iter().map(|name| Key::new(name).as_str().to_string()).chain(names.iter().cloned()).collect();
        Self { title: Key::new(title), names, own }
    }
    fn is_another(&self, titles: &Titles, name: &str) -> bool {
        titles.has(name) && !self.own.contains(name)
    }
}
pub fn invalidate(app: &tauri::AppHandle) {
    if let Ok(mut index) = app.state::<SourceIndex>().0.lock() {
        *index = None;
    }
}
fn index(app: &tauri::AppHandle) -> Result<Arc<Index>> {
    let state = app.state::<SourceIndex>();
    // Holding this lock while building makes concurrent callers wait for one
    // build instead of parsing the same sources in parallel.
    let mut cached = state.0.lock().map_err(error)?;
    if let Some(index) = cached.as_ref() {
        return Ok(index.clone());
    }
    let rows = {
        let db = app.state::<Database>();
        let conn = db.0.lock().map_err(error)?;
        let mut stmt = conn
            .prepare("SELECT id,name,document FROM download_sources WHERE enabled=1 ORDER BY name")
            .map_err(error)?;
        let rows = stmt
            .query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, String>(2)?,
                ))
            })
            .map_err(error)?
            .collect::<std::result::Result<Vec<_>, _>>()
            .map_err(error)?;
        rows
    };
    // Parsing happens after the database lock is released.
    let mut entries = Vec::new();
    for (source_id, source_name, document) in rows {
        let doc: SourceDocument = serde_json::from_str(&document).map_err(error)?;
        // Japanese-only, other-language and bad-dump releases are never offered.
        for entry in doc.downloads.into_iter().filter(|e| super::region::accepted(&e.title)) {
            entries.push(SourceMatch {
                id: entry_id(&entry),
                source_id: source_id.clone(),
                source_name: source_name.clone(),
                entry,
            });
        }
    }
    let index = Arc::new(Index::new(entries));
    *cached = Some(index.clone());
    Ok(index)
}
/// For a catalog just rebuilt; call it without holding the catalog's lock.
pub fn forget_titles(app: &tauri::AppHandle) {
    if let Ok(mut titles) = app.state::<SourceIndex>().1.lock() {
        *titles = None;
    }
}
/// The catalog's names, read once. Without a catalog there are none, and a
/// release only has to hold the title.
fn titles(app: &tauri::AppHandle) -> Arc<Titles> {
    let state = app.state::<SourceIndex>();
    let Ok(mut cached) = state.1.lock() else { return Arc::default() };
    if let Some(titles) = cached.as_ref() {
        return titles.clone();
    }
    match crate::metadata::with_index(app, all_titles) {
        Ok(titles) => cached.insert(Arc::new(titles)).clone(),
        Err(_) => Arc::default(),
    }
}
fn all_titles(conn: &rusqlite::Connection) -> Result<Titles> {
    // An expansion comes with its game: "Elden Ring Shadow of the Erdtree".
    let mut stmt = conn
        .prepare("SELECT n.norm, g.name, n.canonical FROM names n JOIN games g ON g.id=n.id WHERE IFNULL(g.release_type,'')<>'DLC'")
        .map_err(error)?;
    let mut titles = Titles::default();
    let mut rows = stmt.query([]).map_err(error)?;
    while let Some(row) = rows.next().map_err(error)? {
        titles.add(row.get_ref(0).map_err(error)?.as_str().map_err(error)?);
        if row.get::<_, bool>(2).map_err(error)? {
            let name = row.get_ref(1).map_err(error)?.as_str().map_err(error)?;
            titles.add(name);
            // "Doom II: Hell on Earth" is released as "Doom II".
            if let Some(short) = before_subtitle(name) {
                titles.add(short);
            }
        }
    }
    Ok(titles)
}
impl Index {
    fn new(entries: Vec<SourceMatch>) -> Self {
        let keys = entries.iter().map(|m| Key::new(&m.entry.title)).collect();
        let mut cores: HashMap<String, Vec<usize>> = HashMap::new();
        for (i, m) in entries.iter().enumerate() {
            cores.entry(core(&m.entry.title)).or_default().push(i);
        }
        Self { entries, keys, cores }
    }
    /// Releases of a game, those called exactly like it first, then by language.
    fn matching(&self, wanted: &Wanted, titles: &Titles) -> Vec<&SourceMatch> {
        let exact: HashSet<usize> =
            wanted.names.iter().filter_map(|name| self.cores.get(name)).flatten().copied().collect();
        let mut found: Vec<usize> = (0..self.entries.len())
            .filter(|i| exact.contains(i) || self.keys[*i].names(&wanted.title, |name| wanted.is_another(titles, name)))
            .collect();
        // Portuguese first, then English, Europe and untagged releases.
        found.sort_by_key(|i| (!exact.contains(i), super::region::fit(&self.entries[*i].entry.title)));
        found.into_iter().map(|i| &self.entries[i]).collect()
    }
    /// Which games have at least one release, in one pass over the index.
    fn available(&self, wanted: &[Wanted], titles: &Titles) -> Result<Vec<bool>> {
        let mut found: Vec<bool> =
            wanted.iter().map(|w| w.names.iter().any(|name| self.cores.contains_key(name))).collect();
        // One or two letters appear in too many names to mean the game.
        let checked: Vec<usize> =
            (0..wanted.len()).filter(|&i| !found[i] && wanted[i].title.as_str().len() >= 3).collect();
        if checked.is_empty() {
            return Ok(found);
        }
        let searcher =
            aho_corasick::AhoCorasick::new(checked.iter().map(|&i| wanted[i].title.as_str())).map_err(error)?;
        let mut remaining = checked.len();
        for key in &self.keys {
            for hit in searcher.find_overlapping_iter(key.as_str()) {
                let game = checked[hit.pattern().as_usize()];
                if !found[game]
                    && key.names_at(hit.start(), hit.end(), |name| wanted[game].is_another(titles, name))
                {
                    found[game] = true;
                    remaining -= 1;
                }
            }
            if remaining == 0 {
                break;
            }
        }
        Ok(found)
    }
}
/// Adds the catalog's other names for each game. Without a catalog yet, only
/// the title itself is searched.
fn wanted(app: &tauri::AppHandle, titles: &[String]) -> Vec<Wanted> {
    let aliases = crate::metadata::with_index(app, |conn| {
        titles
            .iter()
            .map(|title| crate::metadata::other_names(conn, title, before_subtitle(title)))
            .collect::<Result<Vec<_>>>()
    })
    .unwrap_or_else(|_| vec![Vec::new(); titles.len()]);
    titles.iter().zip(&aliases).map(|(title, names)| Wanted::new(title, names)).collect()
}
pub fn find_entry(
    app: &tauri::AppHandle,
    source_id: &str,
    entry_id: &str,
) -> Result<Option<SourceMatch>> {
    Ok(index(app)?
        .entries
        .iter()
        .find(|m| m.source_id == source_id && m.id == entry_id)
        .cloned())
}
pub fn magnet_hash(uri: &str) -> Result<String> {
    if uri.len() > 16384 {
        return Err("Magnet link is too long.".into());
    }
    let url = reqwest::Url::parse(uri).map_err(|_| "Invalid magnet link.")?;
    if url.scheme() != "magnet" {
        return Err("This download requires a magnet link.".into());
    }
    for (_, value) in url.query_pairs().filter(|(k, _)| k == "xt") {
        if let Some(hash) = value.strip_prefix("urn:btih:") {
            if hash.len() == 40 && hash.bytes().all(|c| c.is_ascii_hexdigit()) {
                return Ok(hash.to_lowercase());
            }
            if hash.len() == 32
                && hash
                    .bytes()
                    .all(|c| c.is_ascii_alphabetic() || (b'2'..=b'7').contains(&c))
            {
                // Normalize base32 and hexadecimal representations to the same infohash.
                let mut bits = 0u32;
                let mut count = 0;
                let mut bytes = Vec::new();
                for c in hash.to_ascii_uppercase().bytes() {
                    let n = if c.is_ascii_uppercase() {
                        c - b'A'
                    } else {
                        c - b'2' + 26
                    };
                    bits = (bits << 5) | n as u32;
                    count += 5;
                    if count >= 8 {
                        count -= 8;
                        bytes.push((bits >> count) as u8);
                    }
                }
                return Ok(bytes.iter().map(|b| format!("{b:02x}")).collect());
            }
        }
    }
    Err("Magnet must include a valid BitTorrent v1 infohash (btih).".into())
}
/// An Lince library server on Tailscale or the local network. Tailscale
/// encrypts its own traffic; a local network does not, which the player chose
/// when allowing it. Plain HTTP is accepted only for those addresses and only
/// for the server's own paths, so a source cannot point it at anything else.
pub fn library_server_url(url: &reqwest::Url) -> bool {
    url.scheme() == "http"
        && url.username().is_empty()
        && url.password().is_none()
        && url
            .host_str()
            .and_then(|host| host.parse::<std::net::Ipv4Addr>().ok())
            .is_some_and(|ip| {
                crate::library_server::is_tailscale(ip) || crate::library_server::is_lan(ip)
            })
        && library_server_path(url.path())
}
/// `/api/source`, or `/api/games/<uuid>/file` with an optional file name.
fn library_server_path(path: &str) -> bool {
    if path == "/api/source" {
        return true;
    }
    let Some(rest) = path.strip_prefix("/api/games/") else {
        return false;
    };
    let (id, tail) = rest.split_once('/').unwrap_or((rest, ""));
    id.len() == 36
        && id.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-')
        && (tail == "file" || tail.starts_with("file/"))
}
pub fn direct_url(uri: &str) -> Result<reqwest::Url> {
    if uri.len() > 16_384 {
        return Err("Download URL is too long.".into());
    }
    let url = reqwest::Url::parse(uri).map_err(|_| "Invalid download URL.")?;
    if library_server_url(&url) {
        return Ok(url);
    }
    if url.scheme() != "https"
        || url.host_str().is_none()
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err("Direct downloads must use HTTPS without embedded credentials.".into());
    }
    Ok(url)
}
pub fn supported_uri(uri: &str) -> bool {
    magnet_hash(uri).is_ok() || direct_url(uri).is_ok()
}
pub fn download_key(uri: &str) -> String {
    format!("url-{:x}", Sha256::digest(uri.as_bytes()))
}
pub fn entry_id(entry: &SourceEntry) -> String {
    let mut uris = entry.uris.clone();
    uris.sort();
    format!(
        "{:x}",
        Sha256::digest(format!("{}\n{}", entry.title, uris.join("\n")))
    )
}
fn raw_entry(value: &serde_json::Value) -> Option<SourceEntry> {
    let text = |key: &str| value[key].as_str().unwrap_or_default().to_string();
    Some(SourceEntry {
        title: value["title"].as_str()?.to_string(),
        uris: value["uris"].as_array()?.iter().filter_map(|uri| uri.as_str()).map(|uri| uri.trim().to_string()).collect(),
        upload_date: text("uploadDate"),
        file_size: text("fileSize"),
    })
}
pub fn parse_document(text: &str) -> Result<SourceDocument> {
    #[derive(Deserialize)]
    struct Raw {
        name: String,
        downloads: Vec<serde_json::Value>,
    }
    let raw: Raw = serde_json::from_str(text.trim_start_matches('\u{feff}')).map_err(|_| {
        "Invalid source JSON. Expected name and a downloads array with title and uris."
    })?;
    // One entry with a missing or null field must not cost the whole source.
    let mut doc = SourceDocument {
        name: raw.name,
        downloads: raw.downloads.iter().filter_map(raw_entry).collect(),
    };
    doc.name = doc.name.trim().to_string();
    if doc.name.is_empty() || doc.name.len() > 200 || doc.downloads.len() > 100_000 {
        return Err("Invalid source name or too many entries.".into());
    }
    let mut seen = HashSet::new();
    doc.downloads.retain_mut(|e| {
        e.title = e.title.trim().to_string();
        e.uris.retain(|uri| supported_uri(uri));
        e.uris.sort();
        e.uris.dedup();
        !e.title.is_empty()
            && e.title.len() <= 1000
            && e.uris.len() <= 32
            && !e.uris.is_empty()
            && e.upload_date.len() <= 100
            && e.file_size.len() <= 100
            && seen.insert(entry_id(e))
    });
    if doc.downloads.is_empty() {
        return Err("No supported downloads found in this source. Use HTTPS links or BitTorrent v1 magnets.".into());
    }
    Ok(doc)
}
fn fetch_document(url: &str) -> Result<SourceDocument> {
    let url = reqwest::Url::parse(url).map_err(|_| "Enter a valid HTTPS source URL.")?;
    if !library_server_url(&url)
        && (url.scheme() != "https"
        || url.host_str().is_none()
        || !url.username().is_empty()
        || url.password().is_some())
    {
        return Err("Source URL must use HTTPS without embedded credentials.".into());
    }
    // Hosts commonly answer 403 to a request that names no client.
    let client = reqwest::blocking::Client::builder()
        .user_agent(concat!(
            "Lince/",
            env!("CARGO_PKG_VERSION"),
            " (+https://github.com/kauanbgs/lince)"
        ))
        .timeout(Duration::from_secs(45))
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            if attempt.previous().len() >= 5 || attempt.url().scheme() != "https" {
                attempt.stop()
            } else {
                attempt.follow()
            }
        }))
        .build()
        .map_err(error)?;
    let mut response = client
        .get(url)
        .header(reqwest::header::ACCEPT, "application/json, text/plain;q=0.9, */*;q=0.5")
        .send()
        .map_err(|_| "Could not fetch source. Check its URL and your connection.")?;
    if !response.status().is_success() {
        if response.status() == reqwest::StatusCode::FORBIDDEN {
            return Err("This source blocks direct imports (HTTP 403). Download its JSON in your browser, then import the JSON file here.".into());
        }
        return Err(format!(
            "Source returned HTTP {}.",
            response.status().as_u16()
        ));
    }
    let mut text = String::new();
    response
        .read_to_string(&mut text)
        .map_err(|_| "Source must be UTF-8 JSON.")?;
    parse_document(&text)
}
#[tauri::command(async)]
pub fn list_download_sources(db: State<Database>) -> Result<Vec<SourceSummary>> {
    let conn = db.read()?;
    let mut stmt = conn.prepare("SELECT id,name,url,enabled,updated_at,json_array_length(document,'$.downloads') FROM download_sources ORDER BY name").map_err(error)?;
    let rows = stmt
        .query_map([], |r| {
            Ok(SourceSummary {
                id: r.get(0)?,
                name: r.get(1)?,
                url: r.get(2)?,
                enabled: r.get(3)?,
                updated_at: r.get(4)?,
                game_count: r.get(5)?,
            })
        })
        .map_err(error)?;
    rows.collect::<std::result::Result<Vec<_>, _>>()
        .map_err(error)
}
#[tauri::command]
pub async fn save_download_source(
    app: tauri::AppHandle,
    text: Option<String>,
    url: Option<String>,
    id: Option<String>,
) -> Result<()> {
    tauri::async_runtime::spawn_blocking(move || {
        let doc = if let Some(text) = text { parse_document(&text)? } else { fetch_document(url.as_deref().ok_or("Provide JSON or an HTTPS URL." )?)? };
        let id = id.unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
        let db = app.state::<Database>(); let conn = db.0.lock().map_err(error)?;
        conn.execute("INSERT INTO download_sources(id,name,url,updated_at,document) VALUES(?1,?2,?3,?4,?5) ON CONFLICT(id) DO UPDATE SET name=excluded.name,url=excluded.url,updated_at=excluded.updated_at,document=excluded.document",
            params![id,doc.name,url,chrono::Utc::now().to_rfc3339(),serde_json::to_string(&doc).map_err(error)?]).map_err(|_| "Could not save source. This URL may already be registered.".to_string())?;
        drop(conn);
        invalidate(&app);
        Ok(())
    }).await.map_err(error)?
}
#[tauri::command(async)]
pub fn set_download_source(
    app: tauri::AppHandle,
    id: String,
    enabled: bool,
    db: State<Database>,
) -> Result<()> {
    db.0.lock()
        .map_err(error)?
        .execute(
            "UPDATE download_sources SET enabled=?1 WHERE id=?2",
            params![enabled, id],
        )
        .map_err(error)?;
    invalidate(&app);
    Ok(())
}
#[tauri::command(async)]
pub fn remove_download_source(
    app: tauri::AppHandle,
    id: String,
    db: State<Database>,
) -> Result<()> {
    db.0.lock()
        .map_err(error)?
        .execute("DELETE FROM download_sources WHERE id=?1", [id])
        .map_err(error)?;
    invalidate(&app);
    Ok(())
}
const MAX_RELEASES: usize = 400;
#[tauri::command]
pub async fn search_download_sources(
    app: tauri::AppHandle,
    query: String,
) -> Result<Vec<SourceMatch>> {
    tauri::async_runtime::spawn_blocking(move || {
        if query.len() > 1000 {
            return Err("Search is too long.".into());
        }
        let index = index(&app)?;
        let wanted = wanted(&app, &[query]).remove(0);
        // The screen drops other consoles' releases afterwards, so a common
        // name needs room for them here.
        let found = index.matching(&wanted, &titles(&app)).into_iter().take(MAX_RELEASES).cloned().collect();
        Ok(found)
    })
    .await
    .map_err(error)?
}
#[tauri::command]
pub async fn available_download_titles(
    app: tauri::AppHandle,
    titles: Vec<String>,
) -> Result<Vec<String>> {
    let names = titles;
    tauri::async_runtime::spawn_blocking(move || {
        if names.len() > 200 || names.iter().any(|title| title.len() > 300) {
            return Err("Too many game titles to check.".into());
        }
        let index = index(&app)?;
        if index.entries.is_empty() {
            return Ok(Vec::new());
        }
        let found = index.available(&wanted(&app, &names), &self::titles(&app))?;
        Ok(names.into_iter().zip(found).filter_map(|(title, found)| found.then_some(title)).collect())
    })
    .await
    .map_err(error)?
}

#[cfg(test)]
mod tests {
    use super::*;
    const MAGNET: &str = "magnet:?xt=urn:btih:0123456789012345678901234567890123456789";
    #[test]
    fn parses_direct_links_and_filters_unsupported() {
        let text = serde_json::json!({"name":"Test", "downloads":[{"title":"Homebrew", "uris":[MAGNET,"https://example.org/file.zip"], "uploadDate":"2026-10-20", "fileSize":"32 KB"}]}).to_string();
        let doc = parse_document(&text).unwrap();
        assert_eq!(
            doc.downloads[0].uris,
            vec!["https://example.org/file.zip", MAGNET]
        );
    }
    #[test]
    fn accepts_only_safe_direct_urls() {
        assert!(direct_url("https://archive.org/download/game.zip").is_ok());
        for uri in [
            "http://example.org/game.zip",
            "file:///C:/game.zip",
            "https://user:pass@example.org/game.zip",
        ] {
            assert!(direct_url(uri).is_err());
        }
    }
    #[test]
    fn plain_http_is_allowed_only_to_a_library_server() {
        let id = "0b9a3c1e-5d7f-4a62-8c10-3e4f5a6b7c8d";
        for uri in [
            format!("http://100.101.102.103:47821/api/games/{id}/file/Game.gba?t=0123"),
            format!("http://100.64.0.1:47821/api/games/{id}/file?t=0123"),
            format!("http://192.168.0.10:47821/api/games/{id}/file/Game.gba?t=0123"),
            "http://10.0.0.2:47821/api/source?t=0123".to_string(),
        ] {
            assert!(direct_url(&uri).is_ok(), "{uri}");
        }
        for uri in [
            // Not a trusted network.
            "http://127.0.0.1:47821/api/source?t=0123".to_string(),
            "http://8.8.8.8:47821/api/source?t=0123".to_string(),
            "http://100.128.0.1:47821/api/source?t=0123".to_string(),
            "http://example.org/api/source".to_string(),
            // Not one of the server's own paths.
            "http://192.168.0.10:47821/other".to_string(),
            "http://192.168.0.10:47821/api/admin".to_string(),
            "http://192.168.0.10:47821/api/games/not-an-id/file".to_string(),
            format!("http://192.168.0.10:47821/api/games/{id}/config"),
            format!("http://192.168.0.10:47821/api/games/{id}/file2"),
            // Credentials.
            "http://user:pass@100.101.102.103:47821/api/source".to_string(),
        ] {
            assert!(direct_url(&uri).is_err(), "{uri}");
        }
    }
    #[test]
    fn rejects_invalid_documents_and_magnets() {
        for text in ["{}", "{\"name\":\"x\",\"downloads\":[]}", "<html>"] {
            assert!(parse_document(text).is_err());
        }
        for uri in [
            "magnet:?xt=urn:btih:bad",
            "javascript:alert(1)",
            "https://example.org",
        ] {
            assert!(magnet_hash(uri).is_err());
        }
        assert_eq!(
            magnet_hash("magnet:?xt=urn:btih:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA").unwrap(),
            "0".repeat(40)
        );
    }
    fn index_of(titles: &[&str]) -> Index {
        Index::new(
            titles
                .iter()
                .map(|title| SourceMatch {
                    id: title.to_string(),
                    source_id: "s".into(),
                    source_name: "S".into(),
                    entry: SourceEntry {
                        title: title.to_string(),
                        uris: vec![],
                        upload_date: String::new(),
                        file_size: String::new(),
                    },
                })
                .collect(),
        )
    }
    fn found(index: &Index, title: &str, aliases: &[&str]) -> Vec<String> {
        found_among(index, title, aliases, &[])
    }
    fn found_among(index: &Index, title: &str, aliases: &[&str], catalog: &[&str]) -> Vec<String> {
        let mut titles = Titles::default();
        catalog.iter().for_each(|name| titles.add(name));
        let aliases: Vec<String> = aliases.iter().map(|a| a.to_string()).collect();
        let wanted = Wanted::new(title, &aliases);
        let found: Vec<String> = index.matching(&wanted, &titles).iter().map(|m| m.entry.title.clone()).collect();
        // The catalog badge and the list of releases must agree.
        if title.len() >= 3 {
            assert_eq!(index.available(&[wanted], &titles).unwrap(), [!found.is_empty()], "{title}");
        }
        found
    }
    #[test]
    fn finds_releases_despite_spelling_and_punctuation() {
        let index = index_of(&[
            "Need for Speed - Most Wanted (USA)",
            "Assassins Creed 2 (Europe)",
            "Ratchet and Clank (USA)",
            "Super Metroid (Japan, USA)",
        ]);
        assert_eq!(found(&index, "Need for Speed: Most Wanted", &[]), ["Need for Speed - Most Wanted (USA)"]);
        assert_eq!(found(&index, "Assassin's Creed II", &[]), ["Assassins Creed 2 (Europe)"]);
        assert_eq!(found(&index, "Ratchet & Clank", &[]), ["Ratchet and Clank (USA)"]);
        assert_eq!(found(&index, "metroid", &[]), ["Super Metroid (Japan, USA)"]);
        assert!(found(&index, "Need for Speed: Carbon", &[]).is_empty());
        // A title never matches across two entries, and no title matches nothing.
        assert!(found(&index, "Clank Super", &[]).is_empty());
        assert!(found(&index, "", &[]).is_empty());
    }
    #[test]
    fn another_name_must_be_the_whole_release_name() {
        let index = index_of(&["Cuphead v1.3.4 + DLC", "Cuphead Fan Pack", "Batman Arkham City GOTY", "Tomb Raider"]);
        let title = "Cuphead: 'Don't Deal with the Devil'";
        assert_eq!(found(&index, title, &["cuphead"]), ["Cuphead v1.3.4 + DLC"]);
        assert!(found(&index, title, &[]).is_empty());
        assert_eq!(
            found(&index, "Batman: Arkham City: Game of the Year Edition", &[]),
            ["Batman Arkham City GOTY"]
        );
        assert_eq!(found(&index, "Tomb Raider (2013)", &[]), ["Tomb Raider"]);
    }
    #[test]
    fn leaves_out_other_games_that_share_the_name() {
        let index = index_of(&[
            "DOOM v6.66 + Multiplayer [FitGirl Repack]",
            "DOOM Eternal Deluxe Edition v6.66 Rev 2.2",
            "DOOM 3 BFG Edition",
            "Doom 64",
            "DOOM II",
            "The Ultimate Doom",
            "DOOM Deluxe Edition",
            "DOOM Community Pack",
        ]);
        let catalog = ["DOOM", "DOOM Eternal", "Doom 3", "Doom 64", "Doom II", "The Ultimate Doom", "DOOM Deluxe Edition"];
        assert_eq!(
            found_among(&index, "DOOM", &[], &catalog),
            ["DOOM v6.66 + Multiplayer [FitGirl Repack]", "DOOM Deluxe Edition", "DOOM Community Pack"]
        );
        assert_eq!(found_among(&index, "Doom 3", &[], &catalog), ["DOOM 3 BFG Edition"]);
        assert_eq!(
            found_among(&index, "DOOM Eternal", &[], &catalog),
            ["DOOM Eternal Deluxe Edition v6.66 Rev 2.2"]
        );
        // Another name of the same game is not another game.
        let index = index_of(&["Hades 2.0 Update", "Hades II", "Hades Battle Out of Hell"]);
        let catalog = ["Hades", "Hades II", "Hades: Battle Out of Hell"];
        assert_eq!(
            found_among(&index, "Hades", &["hades battle out of hell"], &catalog),
            ["Hades Battle Out of Hell", "Hades 2.0 Update"]
        );
    }
    #[test]
    fn lists_the_game_before_its_sequels_and_then_by_language() {
        let index = index_of(&["Portal 2 (Brazil)", "Portal (USA)", "Portal (Brazil)"]);
        assert_eq!(found(&index, "Portal", &[]), ["Portal (Brazil)", "Portal (USA)", "Portal 2 (Brazil)"]);
    }
    #[test]
    fn one_bad_entry_does_not_reject_the_source() {
        let text = serde_json::json!({"name":"Test","downloads":[
            {"title":"Good","uris":[MAGNET],"uploadDate":null,"fileSize":null},
            {"title":null,"uris":[MAGNET]}, {"title":"No links"}, 3,
            {"title":"Mixed","uris":[null, MAGNET]},
        ]})
        .to_string();
        let doc = parse_document(&text).unwrap();
        let titles: Vec<_> = doc.downloads.iter().map(|e| e.title.as_str()).collect();
        assert_eq!(titles, ["Good", "Mixed"]);
    }
    #[test]
    fn deduplicates_entries() {
        let entry = serde_json::json!({"title":"Test","uris":[MAGNET,MAGNET]});
        let doc = parse_document(
            &serde_json::json!({"name":"Test","downloads":[entry,entry]}).to_string(),
        )
        .unwrap();
        assert_eq!(doc.downloads.len(), 1);
        assert_eq!(doc.downloads[0].uris.len(), 1);
    }
}
