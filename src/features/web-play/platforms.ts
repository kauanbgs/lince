/** EmulatorJS core and libretro-thumbnails folder for each console. */
export const WEB_PLATFORMS: Record<
  string,
  { core: string; thumbnails: string }
> = {
  nes: { core: "nes", thumbnails: "Nintendo - Nintendo Entertainment System" },
  snes: {
    core: "snes",
    thumbnails: "Nintendo - Super Nintendo Entertainment System",
  },
  n64: { core: "n64", thumbnails: "Nintendo - Nintendo 64" },
  gb: { core: "gb", thumbnails: "Nintendo - Game Boy" },
  gbc: { core: "gb", thumbnails: "Nintendo - Game Boy Color" },
  gba: { core: "gba", thumbnails: "Nintendo - Game Boy Advance" },
  nds: { core: "nds", thumbnails: "Nintendo - Nintendo DS" },
  sms: { core: "segaMS", thumbnails: "Sega - Master System - Mark III" },
  genesis: { core: "segaMD", thumbnails: "Sega - Mega Drive - Genesis" },
  gg: { core: "segaGG", thumbnails: "Sega - Game Gear" },
  psx: { core: "psx", thumbnails: "Sony - PlayStation" },
};
