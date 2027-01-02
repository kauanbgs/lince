// Builds a .cue from a disc's .bin files. Inlined in the page by
// scripts/prerender.mjs; the labels come from ToolBox.tsx.
(() => {
  const box = document.getElementById("tool");
  const text = JSON.parse(box.dataset.text);
  const find = (name) => box.querySelector(`[data-${name}]`);
  const SECTOR = 2352;
  /** The gap most disc copies keep before a song: two seconds. */
  const GAP = 150 * SECTOR;
  let url;

  const read = async (file, start, length) =>
    new Uint8Array(await file.slice(start, start + length).arrayBuffer());

  /** { type } of the track a file holds, or { error }. */
  async function track(file) {
    const head = await read(file, 0, 16);
    const data =
      head.length === 16 &&
      head[0] === 0 &&
      head[11] === 0 &&
      head.subarray(1, 11).every((byte) => byte === 0xff);
    if (data) return { type: head[15] === 1 ? "MODE1/2352" : "MODE2/2352" };
    if (!file.size || file.size % SECTOR) return { error: true };
    const start = await read(file, 0, GAP);
    return { type: "AUDIO", gap: file.size > GAP && start.every((byte) => byte === 0) };
  }

  async function build(list) {
    const files = [...list].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
    const tracks = [];
    for (const file of files) tracks.push({ file, ...(await track(file)) });
    return tracks;
  }

  const cue = (tracks) =>
    tracks
      .map(({ file, type, gap }, index) => {
        const lines = [
          `FILE "${file.name}" BINARY`,
          `  TRACK ${String(index + 1).padStart(2, "0")} ${type}`,
        ];
        if (gap && index) lines.push("    INDEX 00 00:00:00", "    INDEX 01 00:02:00");
        else lines.push("    INDEX 01 00:00:00");
        return lines.join("\r\n");
      })
      .join("\r\n") + "\r\n";

  async function show(list) {
    if (!list.length) return;
    const status = find("status");
    const output = find("output");
    const download = find("download");
    output.hidden = download.hidden = true;
    const tracks = await build(list);
    const bad = tracks.find((item) => item.error);
    const problem = bad
      ? text.notDisc.replace("{file}", bad.file.name)
      : tracks.length > 99
        ? text.tooMany
        : tracks[0].type === "AUDIO"
          ? text.noData
          : "";
    if (problem) {
      status.textContent = problem;
      return;
    }
    const content = cue(tracks);
    const name = tracks[0].file.name
      .replace(/\.[^.]+$/, "")
      .replace(/\s*\(track\s*0*1\)\s*$/i, "");
    status.textContent = (tracks.length === 1 ? text.one : text.ready).replace(
      "{count}",
      tracks.length,
    );
    output.textContent = content;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
    download.href = url;
    download.download = `${name}.cue`;
    output.hidden = download.hidden = false;
  }

  window.linceTool = { build, cue, show };
  window.linceFiles(box, show);
})();
