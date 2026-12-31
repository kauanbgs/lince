import { describe, expect, it } from "vitest";
import {
  consoleOfLink,
  parseSize,
  parseSource,
  SourceError,
  splitTitle,
} from "./webSources";

describe("consoleOfLink", () => {
  it("offers the experimental consoles, and not their successors", () => {
    const of = (file: string, title: string) =>
      consoleOfLink(`https://x.test/f/${file}`, title);
    expect(of("Game.z64", "Game")).toBe("n64");
    expect(of("Game.nds", "Game")).toBe("nds");
    expect(of("Game.chd", "Game")).toBe("psx");
    expect(of("Game.zip", "Game [PS1]")).toBe("psx");
    expect(of("Game.iso", "Game (PlayStation)")).toBe("psx");
    expect(of("Game.zip", "Game (Nintendo 64)")).toBe("n64");
    expect(of("Game.iso", "Game (PlayStation 2)")).toBeUndefined();
    expect(of("Game.zip", "Game (Nintendo 3DS)")).toBeUndefined();
    expect(of("Game.iso", "Game")).toBeUndefined();
  });

  it("reads the console from the file's extension", () => {
    expect(consoleOfLink("https://x.test/a/Game%20One.gba", "Game One")).toBe(
      "gba",
    );
    expect(consoleOfLink("https://x.test/Game.md", "Game")).toBe("genesis");
  });
  it("needs a ZIP to say which console it is", () => {
    expect(consoleOfLink("https://x.test/Game.gb.zip", "Game")).toBe("gb");
    expect(
      consoleOfLink(
        "https://x.test/Nintendo%20-%20Game%20Boy%20Advance/Game.zip",
        "Game",
      ),
    ).toBe("gba");
    expect(consoleOfLink("https://x.test/f/Game.zip", "Game [SNES]")).toBe(
      "snes",
    );
    expect(consoleOfLink("https://x.test/f/Game.zip", "Game")).toBeUndefined();
  });
  it("leaves out what a phone's browser can't download or run", () => {
    expect(
      consoleOfLink(`magnet:?xt=urn:btih:${"a".repeat(40)}`, "Game [GBA]"),
    ).toBeUndefined();
    expect(consoleOfLink("http://x.test/Game.gba", "Game")).toBeUndefined();
    expect(
      consoleOfLink("https://x.test/Game.iso", "Game PS2"),
    ).toBeUndefined();
    expect(consoleOfLink("https://x.test/Setup.exe", "Game")).toBeUndefined();
  });
});

describe("splitTitle", () => {
  it("separates the name from the release, without the console", () => {
    expect(splitTitle("Game One (USA) (Rev 1) [GBA]")).toEqual({
      title: "Game One",
      details: "USA, Rev 1",
    });
    expect(splitTitle("Game One")).toEqual({ title: "Game One", details: "" });
  });
});

describe("parseSource", () => {
  const source = (downloads: unknown) =>
    JSON.stringify({ name: "Test", downloads });
  it("keeps only the games that run on a phone", () => {
    const parsed = parseSource(
      source([
        {
          title: "Small (World)",
          uris: ["https://x.test/small.nes"],
          fileSize: "40 KB",
        },
        { title: "PC game", uris: [`magnet:?xt=urn:btih:${"b".repeat(40)}`] },
        {
          title: "Huge [GBA]",
          uris: ["https://x.test/huge.zip"],
          fileSize: "2,5 GB",
        },
        { title: "Broken", uris: null },
        null,
      ]),
    );
    expect(parsed.games.map((x) => [x.title, x.platformId])).toEqual([
      ["Small", "nes"],
    ]);
    expect(parsed.skipped).toBe(4);
  });
  it("gives a game the same id on every update", () => {
    const text = source([
      { title: "Small", uris: ["https://x.test/small.nes"] },
    ]);
    expect(parseSource(text).games[0].id).toBe(parseSource(text).games[0].id);
  });
  it("says why a file is no source", () => {
    const reason = (text: string) => {
      try {
        parseSource(text);
      } catch (error) {
        return (error as SourceError).reason;
      }
    };
    expect(reason("<html>")).toBe("json");
    expect(reason("null")).toBe("json");
    expect(reason('{"name":"x"}')).toBe("json");
    expect(
      reason(source([{ title: "PC", uris: ["https://x.test/a.exe"] }])),
    ).toBe("empty");
  });
});

it("reads the sizes sources write", () => {
  expect(parseSize("4 MB")).toBe(4 * 1024 ** 2);
  expect(parseSize("1.5 GiB")).toBe(1.5 * 1024 ** 3);
  expect(parseSize("?")).toBeUndefined();
});
