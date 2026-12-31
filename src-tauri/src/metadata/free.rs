//! Finds the free games of the LaunchBox catalog, which hides them.
//!
//! LaunchBox records no price. Most free games say so in their description;
//! the best known ones, such as Fortnite, often do not, so they are listed.

use super::normalize;
use crate::database::{error, Result};
use rusqlite::{params_from_iter, Connection};

/// Free games whose description does not say it.
const FREE: &[&str] = &[
    "3D Pinball for Windows: Space Cadet", "Apex Legends", "Asphalt 8: Airborne", "Asphalt 9: Legends",
    "Asphalt Legends Unite", "Brawlhalla", "Counter-Strike 2", "Counter-Strike: Global Offensive", "Crossout",
    "Cry of Fear", "Dauntless", "Deadlock", "Destiny 2", "Disney Speedstorm", "Doki Doki Literature Club", "DOTA 2",
    "eFootball 2023", "eFootball 2024", "eFootball 2025", "Enlisted", "Fall Guys", "Fallout Shelter", "Fortnite",
    "Friday Night Funkin'", "Genshin Impact", "Gwent: The Witcher Card Game", "Hearthstone",
    "Hearthstone: Heroes of Warcraft", "Helltaker", "Heroes of the Storm", "Honkai Impact 3rd", "Honkai: Star Rail",
    "League of Legends", "Legends of Runeterra", "MapleStory", "Marvel Rivals", "MultiVersus", "Naraka: Bladepoint",
    "Neverwinter", "Old School RuneScape", "Once Human", "Overwatch 2", "Path of Exile", "Pokémon Unite",
    "PUBG: Battlegrounds", "PlayerUnknown's Battlegrounds", "Quake Champions", "ROBLOX", "Rocket League",
    "Rogue Company", "RuneScape", "RuneScape 3", "SMITE", "SMITE 2", "SMITE: Battleground of the Gods",
    "Star Trek Online", "Stumble Guys", "Super Animal Royale", "Sven Co-op", "Team Fortress 2", "TERA",
    "The First Descendant", "Tower of Fantasy", "TrackMania Nations Forever", "Trove", "Ultimate Custom Night",
    "Unturned", "VALORANT", "Vampire: The Masquerade: Bloodhunt", "VR Chat", "VRChat", "War Thunder", "Warframe",
    "World of Warships", "Wuthering Waves", "Yu-Gi-Oh! Duel Links", "Zenless Zone Zero",
];
/// Paid games whose description mentions a free mode, demo or other game.
const PAID: &[&str] = &[
    "A-10C Warthog", "Company of Heroes: Gold Edition", "Disturbed: Beyond Aramor", "Gotham City Impostors",
    "Halo Infinite", "Namcot Collection", "Seduce Me 2: The Demon War", "You Have 10 Seconds 2", "Zaccaria Pinball",
];

/// Marks free games with the release type "Free". Running it again is
/// harmless, so an index built by an older version is marked when opened.
pub(super) fn mark(conn: &Connection) -> Result<usize> {
    let slots = |names: &[&str]| vec!["?"; names.len()].join(",");
    let named = |names: &[&str]| format!("id IN (SELECT id FROM names WHERE canonical=1 AND norm IN ({}))", slots(names));
    let sql = format!(
        "UPDATE games SET release_type='Free' WHERE platform IN ('pc','switch','ps3') AND IFNULL(release_type,'')<>'Free' AND ({}
           OR ((REPLACE(overview,'-',' ') LIKE '%free to play%' OR overview LIKE '% is a freeware%')
             AND REPLACE(overview,'-',' ') NOT LIKE '%feel free to play%'
             AND REPLACE(overview,'-',' ') NOT LIKE '%free to playstation%'
             AND NOT {}))",
        named(FREE),
        named(PAID)
    );
    conn.execute(&sql, params_from_iter(FREE.iter().chain(PAID).map(|name| normalize(name)))).map_err(error)
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::params;

    #[test]
    fn marks_known_and_described_free_games_only() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(super::super::INDEX_SCHEMA).unwrap();
        for (id, platform, name, overview) in [
            (1, "pc", "Fortnite", "Build and fight."),
            (2, "pc", "The Finals", "The Finals is a Free-to-Play shooter."),
            (3, "pc", "Halo Infinite", "With a free to play multiplayer."),
            (4, "pc", "Hades", "Feel free to play again."),
            (5, "ps3", "Tomb Raider: Underworld", "Offered for free to PlayStation Plus members."),
            (6, "snes", "TERA", "A cartridge."),
            (7, "pc", "Icy Tower", "Icy Tower is a freeware computer game."),
            (8, "pc", "Portal", "Think."),
        ] {
            conn.execute(
                "INSERT INTO games(id, platform, name, overview, release_type) VALUES(?1,?2,?3,?4,'Released')",
                params![id, platform, name, overview],
            )
            .unwrap();
            conn.execute("INSERT INTO names VALUES(?1,?2,?3,1)", params![id, platform, normalize(name)]).unwrap();
        }
        assert_eq!(mark(&conn).unwrap(), 3);
        assert_eq!(mark(&conn).unwrap(), 0);
        let mut stmt = conn.prepare("SELECT name FROM games WHERE release_type='Free' ORDER BY id").unwrap();
        let free: Vec<String> = stmt.query_map([], |r| r.get(0)).unwrap().map(|r| r.unwrap()).collect();
        assert_eq!(free, ["Fortnite", "The Finals", "Icy Tower"]);
    }
}
