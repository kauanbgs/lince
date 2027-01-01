import { describe, expect, it } from "vitest";
import type { SourceMatch } from "../types";
import { bestLink, namedConsoles, releasesFor } from "./downloadPlatform";

const release = (title: string, uri: string, id = title): SourceMatch => ({
  id,
  title,
  uris: [uri],
  uploadDate: "",
  fileSize: "",
  sourceId: "s",
  sourceName: "Source",
});

describe("download releases per console", () => {
  const ps2 = release(
    "Guitar Hero III - Legends of Rock (USA)",
    "https://archive.org/download/PS2-Redump-2024-Individual-Games-Part6/Guitar%20Hero%20III.zip",
    "ps2",
  );
  const ps3 = release(
    "Guitar Hero III - Legends of Rock (USA)",
    "https://archive.org/download/PS3-Redump-2024-Individual-Games-Part13/Guitar%20Hero%20III.zip",
    "ps3",
  );
  const wii = release(
    "Guitar Hero III - Legends of Rock (USA)",
    "https://archive.org/download/Wii-Redump-2024-Individual-Games-Part3/x.zip",
    "wii",
  );
  const unknown = release(
    "Guitar Hero III: Legends of Rock [USA/ENG]",
    "magnet:?xt=urn:btih:841F86AD25BA0A34931CAACB01F9339ADF47AD9F",
    "unknown",
  );

  it("tells PC releases from consoles'", () => {
    const pc = release("Hades (PC) v1.38", "magnet:?xt=urn:btih:1", "pc");
    const nsw = release("Hades [NSW]", "magnet:?xt=urn:btih:2", "nsw");
    const plain = release("Hades v1.38", "magnet:?xt=urn:btih:3", "plain");
    expect(namedConsoles(release("PC Engine CD", "x"))).toEqual([]);
    expect(
      releasesFor([plain, nsw, pc], { title: "Hades", platformId: "pc" }).map(
        (r) => r.id,
      ),
    ).toEqual(["pc", "plain"]);
    expect(
      releasesFor([pc, nsw], { title: "Hades", platformId: "switch" }).map(
        (r) => r.id,
      ),
    ).toEqual(["nsw"]);
  });
  it("keeps console dumps out of a PC game's downloads", () => {
    const pick = (matches: SourceMatch[], platformId: string) =>
      releasesFor(matches, { title: "Resident Evil 4", platformId }).map(
        (r) => r.id,
      );
    const dump = release("Resident Evil 4 (USA) (Disc 1)", "https://x/a.zip");
    const file = release("Resident Evil 4", "https://x/re4.nsp", "file");
    const pc = release("Resident Evil 4 v1.1 + DLC", "https://x/b.rar", "pc");
    const fromSwitch = {
      ...release("Resident Evil 4 v2", "https://x/c.rar", "nsw"),
      sourceName: "Nintendo Switch",
    };
    expect(pick([dump, file, pc, fromSwitch], "pc")).toEqual(["pc"]);
    expect(pick([dump, pc, fromSwitch], "gamecube")).toEqual([dump.id, "pc"]);
    expect(pick([fromSwitch], "switch")).toEqual(["nsw"]);
  });
  it("knows who releases only PC games", () => {
    const repack = {
      ...release("Stardew Valley – v1.6.0", "magnet:?xt=urn:btih:1"),
      sourceName: "FitGirl",
    };
    const shown = (platformId: string) =>
      releasesFor([repack], { title: "Stardew Valley", platformId });
    expect(shown("pc")).toMatchObject([{ confirmed: true }]);
    expect(shown("dos")).toMatchObject([{ confirmed: false }]);
    expect(shown("ps2")).toEqual([]);
  });
  it("reads the console from links and titles", () => {
    expect(namedConsoles(ps2)).toEqual(["ps2"]);
    expect(namedConsoles(ps3)).toEqual(["ps3"]);
    expect(namedConsoles(wii)).toEqual(["wii"]);
    expect(namedConsoles(unknown)).toEqual([]);
    expect(
      namedConsoles(
        release("Sonic", "https://x/Sega%20-%20Mega%20Drive/s.zip"),
      ),
    ).toEqual(["genesis"]);
    expect(
      namedConsoles(release("Crash", "https://x/Sony%20-%20PlayStation/c.zip")),
    ).toEqual(["psx"]);
    expect(
      namedConsoles(release("Mario", "https://x/Nintendo%20-%20Wii%20U/m.zip")),
    ).toEqual(["wiiu"]);
  });

  it("drops other consoles and lists confirmed releases first", () => {
    const shown = releasesFor([unknown, ps3, wii, ps2], {
      title: "Guitar Hero III: Legends of Rock",
      platformId: "ps2",
    });
    expect(shown.map((r) => [r.id, r.confirmed])).toEqual([
      ["ps2", true],
      ["unknown", false],
    ]);
  });

  it("ignores consoles named by the game itself", () => {
    const gba = release("Sonic Genesis (USA)", "https://x/GBA/s.zip");
    expect(
      releasesFor([gba], { title: "Sonic Genesis", platformId: "gba" }),
    ).toHaveLength(1);
  });

  it("ignores a magnet's trackers and offers PC releases for MS-DOS", () => {
    const magnet = "magnet:?xt=urn:btih:1&dn=Hades&tr=udp://xbox.example:80";
    expect(namedConsoles(release("Hades", magnet))).toEqual([]);
    const doom = release("Doom (PC)", "magnet:?xt=urn:btih:2");
    expect(
      releasesFor([doom], { title: "Doom", platformId: "dos" })[0],
    ).toMatchObject({ confirmed: false });
  });

  it("tells apart games of the same name by the year on the release", () => {
    const names = (title: string, year: number) =>
      releasesFor(
        [
          release("DOOM (1993) + DOOM II", "magnet:?xt=urn:btih:1"),
          release("DOOM (2016)", "magnet:?xt=urn:btih:2"),
          release("DOOM v6.66 build 20161234", "magnet:?xt=urn:btih:3"),
        ],
        { title, platformId: "pc", year },
      ).map((m) => m.title);
    expect(names("DOOM", 2016)).toEqual([
      "DOOM (2016)",
      "DOOM v6.66 build 20161234",
    ]);
    expect(names("DOOM", 1995)).toEqual([
      "DOOM (1993) + DOOM II",
      "DOOM v6.66 build 20161234",
    ]);
    const own = release("Cyberpunk 2077", "magnet:?xt=urn:btih:4");
    expect(
      releasesFor([own], {
        title: "Cyberpunk 2077",
        platformId: "pc",
        year: 2020,
      }),
    ).toHaveLength(1);
  });

  it("prefers a file, then a torrent, over a file host's page", () => {
    const page = "https://gofile.io/d/abc";
    const named = "https://datanodes.to/x/Hades.rar";
    const magnet = "magnet:?xt=urn:btih:1";
    const file = "https://archive.org/download/x/Hades.zip";
    expect(bestLink([named, page, magnet])).toBe(2);
    expect(bestLink([page, file, magnet])).toBe(1);
    expect(bestLink(["https://example.org/get?id=3", magnet])).toBe(1);
    expect(bestLink([page])).toBe(0);
  });
});
