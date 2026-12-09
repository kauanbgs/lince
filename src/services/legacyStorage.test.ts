import { describe, expect, it } from "vitest";
import { migrateLegacyStorage } from "./legacyStorage";

function memoryStorage(entries: Record<string, string>): Storage {
  const map = new Map(Object.entries(entries));
  return {
    get length() {
      return map.size;
    },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
    clear: () => map.clear(),
  };
}

describe("migrateLegacyStorage", () => {
  it("moves OpenRetro keys to Lince without replacing newer values", () => {
    const storage = memoryStorage({
      "openretro-language": "en",
      "openretro-appearance-v1": "old",
      "lince-appearance-v1": "new",
      openretro_party_flag: "1",
      unrelated: "x",
    });
    migrateLegacyStorage(storage);
    expect(storage.getItem("lince-language")).toBe("en");
    expect(storage.getItem("lince-appearance-v1")).toBe("new");
    expect(storage.getItem("lince_party_flag")).toBe("1");
    expect(storage.getItem("unrelated")).toBe("x");
    expect(storage.getItem("openretro-language")).toBeNull();
    expect(storage.getItem("openretro-appearance-v1")).toBeNull();
  });
});
