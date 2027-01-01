import { describe, expect, it } from "vitest";
import { bestMatch, hasHole, matchScore } from "./magnets";
import { consoleOfMagnet, parseSource, readMagnet } from "./webSources";

const TORRENT = "a".repeat(40);
const magnet = (name = "", torrent = TORRENT) =>
  `magnet:?xt=urn:btih:${torrent}${name && `&dn=${encodeURIComponent(name)}`}&tr=udp%3A%2F%2Ft.test`;

describe("magnets in a source", () => {
  it("reads the torrent and its name", () => {
    expect(readMagnet(magnet("Game One (USA).zip"))).toEqual({
      torrent: TORRENT,
      name: "Game One (USA).zip",
    });
    expect(readMagnet("magnet:?dn=Game")).toBeUndefined();
    expect(readMagnet("https://x.test/?xt=urn:btih:" + TORRENT)).toBe(
      undefined,
    );
  });
  it("needs the console in the title or in the name", () => {
    expect(consoleOfMagnet(magnet(), "Game One [GBA]")).toBe("gba");
    expect(consoleOfMagnet(magnet("Game.One.SNES.7z"), "Game One")).toBe(
      "snes",
    );
    expect(consoleOfMagnet(magnet("Game One.z64"), "Game One")).toBe("n64");
    expect(consoleOfMagnet(magnet("Game One"), "Game One v1.2")).toBe(
      undefined,
    );
    expect(consoleOfMagnet(magnet(), "Game One (PlayStation 2)")).toBe(
      undefined,
    );
  });
  it("keeps them, with an id that survives a new tracker", () => {
    const read = (uri: string) =>
      parseSource(
        JSON.stringify({
          name: "Test",
          downloads: [{ title: "Game One (USA) [GBA]", uris: [uri] }],
        }),
      ).games[0];
    const game = read(magnet());
    expect(game.uris).toEqual([]);
    expect(game.magnets).toEqual([magnet()]);
    expect(read(`${magnet()}&tr=udp%3A%2F%2Fother.test`).id).toBe(game.id);
  });
});

describe("the file of a waiting game", () => {
  const waiting = {
    magnet: magnet("Game One Collection"),
    game: {
      id: "x",
      title: "Game One",
      details: "USA",
      platformId: "gba",
      uris: [],
      fileSize: "",
      sourceName: "",
    },
  };
  const file = (path: string, size = 1) => ({ path: path.split("/"), size });
  it("is found by its title or its torrent's name", () => {
    expect(matchScore(waiting, file("Game One (USA).gba"))).toBeGreaterThan(0);
    expect(matchScore(waiting, file("GAME ONE.zip"))).toBeGreaterThan(0);
    expect(
      matchScore(waiting, file("Game One Collection/g1.gba")),
    ).toBeGreaterThan(0);
  });
  it("is not another game, nor another console's", () => {
    expect(matchScore(waiting, file("Game One 2 (USA).gba"))).toBe(0);
    expect(matchScore(waiting, file("Game One (USA).nes"))).toBe(0);
    expect(matchScore(waiting, file("Game One.txt"))).toBe(0);
  });
  it("is the release that was asked for", () => {
    const files = [
      file("Game One Collection/Game One 2 (USA).gba"),
      file("Game One Collection/Game One (Europe).gba"),
      file("Game One Collection/Game One (USA).gba"),
    ];
    expect(bestMatch(waiting, files)).toBe(files[2]);
    expect(bestMatch(waiting, [])).toBeUndefined();
  });
  it("is unfinished while it has a hole", async () => {
    const data = new Uint8Array(5 * 1024 * 1024).fill(7);
    expect(await hasHole(new Blob([data]))).toBe(false);
    data.fill(0, 4_200_001, 4_200_001 + 16_384);
    expect(await hasHole(new Blob([data]))).toBe(true);
  });
});
