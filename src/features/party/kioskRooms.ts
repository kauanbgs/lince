// The kiosks open on this PC. Each one is a room of its own (partySession.ts)
// with its own game, line and stream; the PC's own Party stays apart.
import { createPartySession, type PartySession } from "./partySession";
import type { KioskSetup } from "./partyKiosk";

/** How many kiosks can run at once; the app's runtime allows as many
 * (kiosk.rs). Light games, like SNES, leave room for this many on one PC. */
export const KIOSK_SLOTS = 16;

export interface KioskRoomEntry {
  slot: number;
  name: string;
  session: PartySession;
}

let rooms: KioskRoomEntry[] = [];
const listeners = new Set<() => void>();
/** A slot keeps its session between kiosks: its socket handlers stay valid. */
const sessions = new Map<number, PartySession>();

function changed(next: KioskRoomEntry[]) {
  rooms = next;
  listeners.forEach((fn) => fn());
}

export const kioskRoomsStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  snapshot: () => rooms,
};

/** The first free kiosk slot, or null when every kiosk is open. */
export function freeKioskSlot(open = rooms): number | null {
  for (let slot = 1; slot <= KIOSK_SLOTS; slot++)
    if (!open.some((room) => room.slot === slot)) return slot;
  return null;
}

/** A name for another kiosk: the saved one while no kiosk uses it, else the
 * same name with the first number no open kiosk has ("Fliperama 2"). */
export function nextKioskName(saved: string, open = rooms): string {
  const taken = new Set(open.map((room) => room.name.trim()));
  const name = saved.trim();
  if (!taken.has(name)) return name;
  const base = name.replace(/ \d+$/, "");
  let number = 2;
  while (taken.has(`${base} ${number}`)) number++;
  return `${base} ${number}`;
}

/** Opens a kiosk in the first free slot; null when all are taken. */
export function openKiosk(setup: KioskSetup): number | null {
  const slot = freeKioskSlot();
  if (slot === null) return null;
  let session = sessions.get(slot);
  if (!session) {
    session = createPartySession(slot);
    sessions.set(slot, session);
  }
  changed([...rooms, { slot, name: setup.name.trim(), session }]);
  void session.startParty(setup);
  return slot;
}

/** Closes every kiosk, their rooms and their games. */
export function closeAllKiosks() {
  for (const room of rooms) closeKiosk(room.slot);
}

/** Closes a kiosk, its room and its game. */
export function closeKiosk(slot: number) {
  const room = rooms.find((value) => value.slot === slot);
  if (!room) return;
  room.session.endParty();
  changed(rooms.filter((value) => value !== room));
}
