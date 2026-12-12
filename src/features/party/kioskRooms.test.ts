import { describe, expect, it, vi } from "vitest";

const started: number[] = [];
const ended: number[] = [];
vi.mock("./partySession", () => ({
  createPartySession: (slot: number) => ({
    slot,
    startParty: async () => void started.push(slot),
    endParty: () => void ended.push(slot),
  }),
}));

const {
  closeKiosk,
  freeKioskSlot,
  KIOSK_SLOTS,
  kioskRoomsStore,
  nextKioskName,
  openKiosk,
} = await import("./kioskRooms");

const setup = {
  name: "Fliperama",
  minutes: 15,
  games: [{ id: "a", title: "A" }],
};

describe("kiosk rooms", () => {
  it("opens each kiosk in its own slot, up to the limit, and reuses a closed one", () => {
    expect(KIOSK_SLOTS).toBe(16);
    const all = Array.from({ length: KIOSK_SLOTS }, (_, index) => index + 1);
    expect(all.map(() => openKiosk(setup))).toEqual(all);
    expect(started).toEqual(all);
    expect(openKiosk(setup)).toBeNull();
    expect(freeKioskSlot()).toBeNull();
    closeKiosk(2);
    expect(ended).toEqual([2]);
    expect(kioskRoomsStore.snapshot().map((room) => room.slot)).toEqual(
      all.filter((slot) => slot !== 2),
    );
    expect(openKiosk(setup)).toBe(2);
    const rooms = kioskRoomsStore.snapshot();
    expect(new Set(rooms.map((room) => room.session)).size).toBe(KIOSK_SLOTS);
  });

  it("suggests a name no open kiosk uses", () => {
    const open = (...names: string[]) =>
      names.map((name, index) => ({ slot: index + 1, name }) as never);
    expect(nextKioskName("Fliperama", open())).toBe("Fliperama");
    expect(nextKioskName("Fliperama", open("Fliperama"))).toBe("Fliperama 2");
    expect(nextKioskName("Fliperama 2", open("Fliperama", "Fliperama 2"))).toBe(
      "Fliperama 3",
    );
    expect(nextKioskName("Fliperama", open("Fliperama", "Fliperama 3"))).toBe(
      "Fliperama 2",
    );
    expect(nextKioskName("Sala 2", open("Outra"))).toBe("Sala 2");
  });
});
