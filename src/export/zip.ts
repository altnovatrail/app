// The ZIP of the export: written of entries deflated or stored as they are, with their names in
// UTF-8, and read by its central directory, as api's part of it comes. No archive of this app
// nears the limits of the plain format — 4 GB, 65,535 entries —: past them nothing is written.
// No DOM.

/** An archive that is not one this reader takes, or one too large to write. */
export class ZipError extends Error {}

/** An entry to write: its path, its bytes, and whether they go in as they are. */
export interface Entry {
  readonly name: string;
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** Not deflated: an archive already, whose bytes gain nothing. */
  readonly stored?: boolean;
}

/** An entry as it lies in an archive: its bytes deflated already, for one made of many. */
export interface Packed {
  readonly name: string;
  readonly crc: number;
  readonly size: number;
  readonly deflated: boolean;
  readonly body: Blob;
}

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
/** The sizes and the sum stand after the bytes: read from the central directory alone. */
const UTF8 = 0x0800;
const ENCRYPTED = 0x0001;
const STORED = 0;
const DEFLATED = 8;
const LIMIT = 0xffffffff;
const MAX_ENTRIES = 0xffff;

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** The CRC-32 of an entry's bytes. */
export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = (TABLE[(c ^ byte) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Bytes through a stream of the browser's own compression. */
function through(body: Blob, by: CompressionStream | DecompressionStream): Promise<Blob> {
  // The types of the two streams of bytes differ in their buffers alone.
  const stream = by as unknown as ReadableWritablePair<
    Uint8Array<ArrayBuffer>,
    Uint8Array<ArrayBuffer>
  >;
  return new Response(body.stream().pipeThrough(stream)).blob();
}

/** An entry made ready for the archive: deflated, unless it is to be stored. */
export async function pack({ name, bytes, stored = false }: Entry): Promise<Packed> {
  const plain = new Blob([bytes]);
  const body = stored ? plain : await through(plain, new CompressionStream("deflate-raw"));
  return { name, crc: crc32(bytes), size: bytes.length, deflated: !stored, body };
}

/** A date as DOS writes it, by the clock of the device: from 1980, in steps of two seconds. */
function dosTime(at: Date): { readonly time: number; readonly date: number } {
  const year = Math.min(Math.max(at.getFullYear() - 1980, 0), 127);
  return {
    time: (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1),
    date: (year << 9) | ((at.getMonth() + 1) << 5) | at.getDate(),
  };
}

/** The archive of the entries, in their order. */
export function writeZip(entries: readonly Packed[], at: Date): Blob {
  if (entries.length > MAX_ENTRIES) throw new ZipError("too many entries");
  const encoder = new TextEncoder();
  const { time, date } = dosTime(at);
  const parts: (Blob | Uint8Array<ArrayBuffer>)[] = [];
  const central: Uint8Array<ArrayBuffer>[] = [];
  const seen = new Set<string>();
  let offset = 0;
  for (const { name, crc, size, deflated, body } of entries) {
    if (seen.has(name)) throw new ZipError(`two entries ${name}`);
    seen.add(name);
    const path = encoder.encode(name);
    // The fields the local header and the central one share, from the version to the extra field.
    const shared = new DataView(new ArrayBuffer(26));
    shared.setUint16(0, 20, true);
    shared.setUint16(2, UTF8, true);
    shared.setUint16(4, deflated ? DEFLATED : STORED, true);
    shared.setUint16(6, time, true);
    shared.setUint16(8, date, true);
    shared.setUint32(10, crc, true);
    shared.setUint32(14, body.size, true);
    shared.setUint32(18, size, true);
    shared.setUint16(22, path.length, true);
    const fields = new Uint8Array(shared.buffer);
    const local = new Uint8Array(30 + path.length);
    new DataView(local.buffer).setUint32(0, LOCAL, true);
    local.set(fields, 4);
    local.set(path, 30);
    const entry = new Uint8Array(46 + path.length);
    const view = new DataView(entry.buffer);
    view.setUint32(0, CENTRAL, true);
    view.setUint16(4, 20, true);
    entry.set(fields, 6);
    view.setUint32(42, offset, true);
    entry.set(path, 46);
    central.push(entry);
    parts.push(local, body);
    offset += local.length + body.size;
    if (offset > LIMIT || size > LIMIT) throw new ZipError("too large");
  }
  const length = central.reduce((sum, each) => sum + each.length, 0);
  if (offset + length > LIMIT) throw new ZipError("too large");
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, END, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, length, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: "application/zip" });
}

/** Where the end of the central directory lies: the last of its marks that ends the archive. */
function endOf(view: DataView): number {
  for (let at = view.byteLength - 22; at >= 0 && at >= view.byteLength - 22 - 0xffff; at -= 1) {
    if (view.getUint32(at, true) !== END) continue;
    if (at + 22 + view.getUint16(at + 20, true) === view.byteLength) return at;
  }
  throw new ZipError("no central directory");
}

/** Whether a path of an entry is one the export allows: relative, with no part "..". */
function isPath(name: string): boolean {
  return !/^([/\\]|[A-Za-z]:)/.test(name) && !name.split(/[/\\]/).includes("..");
}

/** The files of an archive by their paths, each held to its sum; refused whole for one that fails. */
export async function readZip(bytes: Uint8Array<ArrayBuffer>): Promise<Map<string, Uint8Array>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.byteLength < 22) throw new ZipError("not an archive");
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const files = new Map<string, Uint8Array>();
  try {
    const end = endOf(view);
    let at = view.getUint32(end + 16, true);
    for (let left = view.getUint16(end + 10, true); left > 0; left -= 1) {
      if (view.getUint32(at, true) !== CENTRAL) throw new ZipError("no entry where one is named");
      const method = view.getUint16(at + 10, true);
      const crc = view.getUint32(at + 16, true);
      const packed = view.getUint32(at + 20, true);
      const size = view.getUint32(at + 24, true);
      const named = view.getUint16(at + 28, true);
      const local = view.getUint32(at + 42, true);
      const name = decoder.decode(bytes.subarray(at + 46, at + 46 + named));
      at += 46 + named + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
      if (!isPath(name)) throw new ZipError(`a path outside: ${name}`);
      if (files.has(name)) throw new ZipError(`two entries ${name}`);
      if ((view.getUint16(local + 6, true) & ENCRYPTED) !== 0) throw new ZipError("encrypted");
      if (view.getUint32(local, true) !== LOCAL) throw new ZipError(`no entry ${name}`);
      const from = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      if (from + packed > view.byteLength) throw new ZipError(`cut short: ${name}`);
      const body = bytes.slice(from, from + packed);
      let plain: Uint8Array;
      if (method === STORED) plain = body;
      else if (method === DEFLATED) {
        const whole = await through(new Blob([body]), new DecompressionStream("deflate-raw"));
        plain = new Uint8Array(await whole.arrayBuffer());
      } else throw new ZipError(`a method of its own: ${name}`);
      if (plain.length !== size || crc32(plain) !== crc) throw new ZipError(`damaged: ${name}`);
      files.set(name, plain);
    }
  } catch (reason) {
    if (reason instanceof ZipError) throw reason;
    throw new ZipError("damaged", { cause: reason });
  }
  return files;
}
