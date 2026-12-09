/**
 * OpenRetro became Lince: settings saved before the rename sit under
 * "openretro-" and "openretro_" keys. They move to the Lince names once,
 * before any module reads them, so main.tsx imports this first.
 */
export function migrateLegacyStorage(storage: Storage): void {
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key && /^openretro[-_]/.test(key)) keys.push(key);
  }
  for (const key of keys) {
    const next = `lince${key.slice("openretro".length)}`;
    const value = storage.getItem(key);
    if (value !== null && storage.getItem(next) === null) storage.setItem(next, value);
    storage.removeItem(key);
  }
}

try {
  migrateLegacyStorage(window.localStorage);
} catch {
  // Storage can be unavailable (private windows); there is nothing to move.
}
