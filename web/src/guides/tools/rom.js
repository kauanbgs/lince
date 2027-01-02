// Tells a game file's console by its content. Inlined in the page by
// scripts/prerender.mjs; names and advice come from toolText.ts.
(() => {
  const box = document.getElementById("tool");
  const text = JSON.parse(box.dataset.text);
  const find = (name) => box.querySelector(`[data-${name}]`);
  /** PS1 and PS2 discs name their program in SYSTEM.CNF, near the start. */
  const DISC_SCAN = 8 * 1024 * 1024;

  const ascii = (bytes, start, length) =>
    String.fromCharCode(...bytes.subarray(start, start + length));
  const has = (bytes, start, values) =>
    values.every((value, index) => bytes[start + index] === value);

  /** Super Nintendo: the checksum and its complement add up to 0xFFFF. */
  function snes(bytes, size) {
    const extra = size % 1024 === 512 ? 512 : 0;
    return [0x7fc0, 0xffc0, 0x40ffc0].some((base) => {
      const at = base + extra;
      if (bytes.length < at + 0x40) return false;
      const word = (offset) => bytes[at + offset] | (bytes[at + offset + 1] << 8);
      return word(0x1e) !== 0 && word(0x1c) + word(0x1e) === 0xffff && (bytes[at + 0x15] & 0xe0) === 0x20;
    });
  }

  /** PS1 and PS2 discs, from the text of SYSTEM.CNF. */
  function playstation(bytes) {
    const start = new TextDecoder("latin1").decode(bytes);
    if (/BOOT2\s*=\s*cdrom0/i.test(start)) return "ps2";
    if (/BOOT\s*=\s*cdrom/i.test(start)) return "ps1";
    return "";
  }

  async function identify(file) {
    const size = file.size;
    const read = async (start, length) =>
      new Uint8Array(await file.slice(start, start + length).arrayBuffer());
    const bytes = await read(0, 0x10040);

    if (ascii(bytes, 0, 4) === "NES\x1a") return "nes";
    if (
      has(bytes, 0, [0x80, 0x37, 0x12, 0x40]) ||
      has(bytes, 0, [0x37, 0x80, 0x40, 0x12]) ||
      has(bytes, 0, [0x40, 0x12, 0x37, 0x80])
    )
      return "n64";
    if (ascii(bytes, 0, 8) === "MComprHD") return "chd";
    if (ascii(bytes, 0, 4) === "CISO") return "cso";
    if (ascii(bytes, 0, 4) === "\0PBP") return "pbp";
    if (ascii(bytes, 0, 4) === "PFS0" || ascii(bytes, 0x100, 4) === "HEAD") return "switch";
    if (
      ascii(bytes, 0, 5) === "PATCH" ||
      ["BPS1", "UPS1"].includes(ascii(bytes, 0, 4)) ||
      has(bytes, 0, [0xd6, 0xc3, 0xc4])
    )
      return "patch";
    if (
      ascii(bytes, 0, 4) === "PK\x03\x04" ||
      ascii(bytes, 0, 4) === "Rar!" ||
      has(bytes, 0, [0x37, 0x7a, 0xbc, 0xaf])
    )
      return "archive";
    if (has(bytes, 0x1c, [0xc2, 0x33, 0x9f, 0x3d])) return "gamecube";
    if (has(bytes, 0x18, [0x5d, 0x1c, 0x9e, 0xa3])) return "wii";
    if (has(bytes, 0xc0, [0x24, 0xff, 0xae, 0x51])) return "nds";
    if (has(bytes, 4, [0x24, 0xff, 0xae, 0x51]) && bytes[0xb2] === 0x96) return "gba";
    if (has(bytes, 0x104, [0xce, 0xed, 0x66, 0x66]))
      return bytes[0x143] & 0x80 ? "gbc" : "gb";
    const sega = ascii(bytes, 0x100, 16);
    if (sega.includes("SEGA 32X")) return "32x";
    if (/^ ?SEGA/.test(sega)) return "genesis";
    for (const at of [0x1ff0, 0x3ff0, 0x7ff0])
      if (ascii(bytes, at, 8) === "TMR SEGA")
        return bytes[at + 15] >> 4 >= 5 ? "gg" : "sms";
    if (ascii(bytes, 0x800, 12) === "PlayStation3") return "ps3";

    // A disc: sectors of 2048 bytes (.iso) or 2352 (.bin, data after a header).
    const raw = has(bytes, 0, [0, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0]);
    const volume = raw ? 16 * 2352 + (bytes[15] === 1 ? 16 : 24) : 0x8000;
    if (ascii(bytes, volume + 1, 5) === "CD001") {
      const system = ascii(bytes, volume + 8, 32);
      if (system.startsWith("PSP GAME")) return "psp";
      if (system.startsWith("PLAYSTATION"))
        return playstation(await read(0, DISC_SCAN)) || "playstation";
      return "disc";
    }
    if (snes(size <= 8 * 1024 * 1024 ? await read(0, size) : bytes, size)) return "snes";
    if (ascii(bytes, 0, 2) === "MZ") return "program";
    return "unknown";
  }

  async function show(files) {
    if (!files.length) return;
    const id = await identify(files[0]);
    const [name, advice, link] = text.results[id];
    find("status").textContent = files[0].name;
    find("name").textContent = name;
    find("advice").textContent = advice;
    const anchor = find("link");
    anchor.hidden = !link;
    if (link) {
      anchor.href = link[0];
      anchor.textContent = link[1];
    }
    find("result").hidden = false;
  }

  window.linceTool = { identify, show };
  window.linceFiles(box, show);
})();
