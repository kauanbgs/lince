// Reads ZIP files in the browser: enough to take a ROM out of the archive it
// was shared in. The browser itself does the decompression.

export interface ZipEntry {
  name: string;
  size: number;
  read: () => Promise<Blob>;
}

const END = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

export async function isZip(file: Blob): Promise<boolean> {
  if (file.size < 22) return false;
  const head = new DataView(await file.slice(0, 4).arrayBuffer());
  return head.getUint32(0, true) === LOCAL;
}

/** The files inside a ZIP. Throws on an archive it can't read. */
export async function zipEntries(file: Blob): Promise<ZipEntry[]> {
  // The index ends the file, followed only by a comment of up to 64 KB.
  const tailStart = Math.max(0, file.size - 65_557);
  const tail = new DataView(await file.slice(tailStart).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== END) end--;
  if (end < 0) throw new Error("zip: no index");
  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const start = tail.getUint32(end + 16, true);
  const index = new DataView(
    await file.slice(start, start + size).arrayBuffer(),
  );
  const entries: ZipEntry[] = [];
  for (let i = 0, at = 0; i < count; i++) {
    if (at + 46 > index.byteLength || index.getUint32(at, true) !== CENTRAL)
      throw new Error("zip: broken index");
    const flags = index.getUint16(at + 8, true);
    const method = index.getUint16(at + 10, true);
    const packed = index.getUint32(at + 20, true);
    const full = index.getUint32(at + 24, true);
    const nameLength = index.getUint16(at + 28, true);
    const offset = index.getUint32(at + 42, true);
    const name = new TextDecoder().decode(
      new Uint8Array(index.buffer, at + 46, nameLength),
    );
    at +=
      46 +
      nameLength +
      index.getUint16(at + 30, true) +
      index.getUint16(at + 32, true);
    if (name.endsWith("/")) continue;
    entries.push({
      name,
      size: full,
      read: async () => {
        // Bit 0: the file has a password. Methods: 0 stored, 8 deflate.
        if (flags & 1 || (method !== 0 && method !== 8))
          throw new Error("zip: unsupported entry");
        const local = new DataView(
          await file.slice(offset, offset + 30).arrayBuffer(),
        );
        if (local.getUint32(0, true) !== LOCAL)
          throw new Error("zip: broken entry");
        const data =
          offset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
        const body = file.slice(data, data + packed);
        if (method === 0) return body;
        return new Response(
          body.stream().pipeThrough(new DecompressionStream("deflate-raw")),
        ).blob();
      },
    });
  }
  return entries;
}
