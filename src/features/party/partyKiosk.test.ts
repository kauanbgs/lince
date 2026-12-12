import { describe, expect, it, vi } from "vitest";
import {
  closeKioskGame,
  kioskMessage,
  kioskSetupError,
  switchKioskGame,
  type KioskRuntime,
} from "./partyKiosk";

const setup = {
  name: "Fliperama",
  minutes: 15,
  games: [{ id: "a1b2", title: "Homebrew" }],
};
function runtime(start: string | null, closesAfter = 1) {
  let current = start,
    polls = 0,
    quitting = false;
  const log: string[] = [];
  const fake: KioskRuntime = {
    running: async () => {
      if (quitting && ++polls > closesAfter) {
        current = null;
        quitting = false;
      }
      return current;
    },
    quit: async () => {
      log.push(`quit ${current}`);
      quitting = true;
    },
    launch: async (id) => {
      log.push(`launch ${id}`);
      current = id;
    },
    sleep: async () => {},
  };
  return { fake, log };
}

describe("Kiosk mode", () => {
  it("checks the setup before opening a room", () => {
    expect(kioskSetupError(setup)).toBeNull();
    expect(kioskSetupError({ ...setup, name: " " })).toMatch(/nome/);
    expect(kioskSetupError({ ...setup, minutes: 7 })).toMatch(/duração/);
    expect(kioskSetupError({ ...setup, games: [] })).toMatch(
      /jogo do quiosque/,
    );
    expect(
      kioskSetupError({
        ...setup,
        games: [...setup.games, { id: "b2", title: "B" }],
      }),
    ).toMatch(/um jogo só/);
    expect(
      kioskSetupError({ ...setup, games: [{ id: "../x y", title: "X" }] }),
    ).toMatch(/não pode/);
  });
  it("sends trimmed names and titles", () => {
    expect(
      kioskMessage({
        ...setup,
        name: "  Fliperama ",
        games: [{ id: "a1", title: "   " }],
      }),
    ).toEqual({
      name: "Fliperama",
      minutes: 15,
      games: [{ id: "a1", title: "a1" }],
    });
  });
  it("sends only artwork from the catalogs' image hosts", () => {
    const art = (cover: string, background: string) =>
      kioskMessage({
        ...setup,
        games: [{ id: "a1", title: "A", cover, background }],
      }).games[0];
    expect(
      art(
        "https://images.launchbox-app.com/5654012a.jpg",
        "https://images.igdb.com/igdb/image/upload/t_1080p/abc.jpg",
      ),
    ).toEqual({
      id: "a1",
      title: "A",
      cover: "https://images.launchbox-app.com/5654012a.jpg",
      background: "https://images.igdb.com/igdb/image/upload/t_1080p/abc.jpg",
    });
    expect(
      art(
        "http://images.launchbox-app.com/a.jpg",
        "https://images.igdb.com.evil.test/a.jpg",
      ),
    ).toEqual({ id: "a1", title: "A" });
    expect(art("asset://localhost/C:/cover.jpg", "")).toEqual({
      id: "a1",
      title: "A",
    });
  });
  it("closes the previous game before opening the picked one", async () => {
    const { fake, log } = runtime("old", 2);
    expect(await switchKioskGame(fake, "new")).toBe("opened");
    expect(log).toEqual(["quit old", "launch new"]);
  });
  it("keeps the same game running when it is picked again", async () => {
    const { fake, log } = runtime("same");
    expect(await switchKioskGame(fake, "same")).toBe("already");
    expect(log).toEqual([]);
  });
  it("reports the game open while it runs, without waiting for it to end", async () => {
    const { fake, log } = runtime(null);
    let current: string | null = null;
    fake.running = async () => current;
    // Like Lince, launching settles only when the game closes.
    fake.launch = (id) => {
      log.push(`launch ${id}`);
      current = id;
      return new Promise(() => {});
    };
    expect(await switchKioskGame(fake, "game")).toBe("opened");
    expect(log).toEqual(["launch game"]);
  });
  it("reports a game that fails to start", async () => {
    const { fake } = runtime(null);
    fake.launch = async () => {
      throw new Error("Emulador não encontrado.");
    };
    await expect(switchKioskGame(fake, "game")).rejects.toThrow(
      /Emulador não encontrado/,
    );
  });
  it("gives up when the previous game does not close", async () => {
    const { fake } = runtime("stuck", Infinity);
    const launch = vi.spyOn(fake, "launch");
    await expect(closeKioskGame(fake, 1000)).rejects.toThrow(/não fechou/);
    expect(launch).not.toHaveBeenCalled();
  });
});
