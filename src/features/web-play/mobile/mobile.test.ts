import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { consoleOfFile, parseSource } from "../webSources";
import { zipEntries } from "../zip";
import { searchTiles, sourceTiles } from "./catalog";
import { directions, DPAD, pressedValue } from "./pads";
import { penAt } from "./stylus";

/** A ZIP with one file, as any archiver writes it. */
function zip(name: string, data: Uint8Array): Blob {
  const body = deflateRawSync(data);
  const file = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt16LE(file.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(body.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(file.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(46 + file.length, 12);
  end.writeUInt32LE(30 + file.length + body.length, 16);
  return new Blob([Buffer.concat([local, file, body, central, file, end])]);
}

describe("ZIP", () => {
  it("takes the game out", async () => {
    const data = new Uint8Array(5000).map((_, i) => i % 7);
    const [entry] = await zipEntries(zip("folder/Game.gba", data));
    expect(entry.name).toBe("folder/Game.gba");
    expect(new Uint8Array(await (await entry.read()).arrayBuffer())).toEqual(
      data,
    );
  });
  it("refuses what is not one", async () => {
    await expect(zipEntries(new Blob(["x".repeat(100)]))).rejects.toThrow();
  });
});

describe("catalog", () => {
  const tiles = sourceTiles([
    parseSource(
      JSON.stringify({
        name: "Test",
        downloads: [
          { title: "Pokétest (Japan)", uris: ["https://x.test/j.gb"] },
          { title: "Pokétest (USA) (Beta)", uris: ["https://x.test/b.gb"] },
          { title: "Pokétest (USA)", uris: ["https://x.test/u.gb"] },
          { title: "Another Test", uris: ["https://x.test/a.gb"] },
        ],
      }),
    ),
  ]);
  it("shows a game once, with the finished release first", () => {
    expect(tiles).toHaveLength(2);
    const versions = tiles.find((x) => x.title === "Pokétest")!.versions!;
    expect(versions.map((x) => x.details)).toEqual([
      "USA",
      "Japan",
      "USA, Beta",
    ]);
  });
  it("finds it without the accent", () => {
    expect(searchTiles(tiles, "poketest").map((x) => x.title)).toEqual([
      "Pokétest",
    ]);
    expect(searchTiles(tiles, "doom")).toEqual([]);
  });
});

describe("d-pad", () => {
  it("reads straight lines, diagonals and a resting thumb", () => {
    expect(directions(0.9, 0.1)).toEqual([DPAD.right]);
    expect(directions(-0.1, -0.9)).toEqual([DPAD.up]);
    expect(directions(-0.6, 0.6)).toEqual([DPAD.left, DPAD.down]);
    expect(directions(0.05, 0.05)).toEqual([]);
  });
});

it("finds the pen on the DS's lower screen", () => {
  // 390 wide, 384 high: one point is one DS pixel, 67 points of margin.
  const box = { left: 0, top: 10, width: 390, height: 384 };
  expect(penAt(box, 67, 202)).toEqual({ x: 0, y: 0 });
  expect(penAt(box, 67 + 128, 202 + 96)).toEqual({ x: 128, y: 96 });
  // The upper screen and the margins don't take touches, unless the finger
  // slid there.
  expect(penAt(box, 200, 100)).toBeUndefined();
  expect(penAt(box, 20, 300)).toBeUndefined();
  expect(penAt(box, 20, 100, true)).toEqual({ x: 0, y: 0 });
});

it("never sends an analog input as a plain press", () => {
  expect(pressedValue(8)).toBe(1);
  expect(pressedValue(23)).toBe(0x7fff);
});

it("knows the discs and cards by name and size", () => {
  expect(consoleOfFile("Sonic.bin", 1_000_000)).toBe("genesis");
  expect(consoleOfFile("Crash.bin", 400_000_000)).toBe("psx");
  expect(consoleOfFile("Mario.z64")).toBe("n64");
  expect(consoleOfFile("Mario.nds")).toBe("nds");
});
