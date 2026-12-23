// The archive of the export, written and read back, and the archives its reader refuses: damaged,
// cut short, encrypted, of another method, with a path outside or named twice.
import { describe, expect, it } from "vitest";
import { crc32, pack, readZip, writeZip, ZipError } from "./zip.ts";

const bytes = (text: string) => new TextEncoder().encode(text);
const text = (read: Uint8Array | undefined) => new TextDecoder().decode(read);
const AT = new Date(2026, 11, 7, 23, 59, 30);

async function archive(files: Record<string, string>, stored = false) {
  const packed = [];
  for (const [name, body] of Object.entries(files)) {
    packed.push(await pack({ name, bytes: bytes(body), stored }));
  }
  return new Uint8Array(await writeZip(packed, AT).arrayBuffer());
}

/** Where the entry's record in the central directory begins. */
function central(zip: Uint8Array): number {
  return new DataView(zip.buffer).getUint32(zip.length - 22 + 16, true);
}

describe("the archive", () => {
  it("sums as every archiver does", () => {
    expect(crc32(bytes("123456789"))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it.each([true, false])("gives back what went in, stored %s", async (stored) => {
    const files = { "a.json": "{}", "папка/файл 🦊.json": "x".repeat(5000), "empty.txt": "" };
    const zip = await archive(files, stored);
    const read = await readZip(zip);
    expect([...read.keys()]).toEqual(Object.keys(files));
    for (const [name, body] of Object.entries(files)) expect(text(read.get(name))).toBe(body);
    expect(zip.length > 5000).toBe(stored);
  });

  it("is read from the middle of a buffer, with a comment at its end", async () => {
    const zip = await archive({ a: "one" });
    const long = new Uint8Array(zip.length + 12);
    long.set(zip, 10);
    long[10 + zip.length - 2] = 2;
    expect(text((await readZip(long.subarray(10))).get("a"))).toBe("one");
  });

  it("holds each name once, and no more than the format counts", async () => {
    const one = await pack({ name: "a", bytes: bytes("one") });
    expect(() => writeZip([one, one], AT)).toThrow("two entries a");
    expect(() => writeZip(Array(65_536).fill(one), AT)).toThrow("too many entries");
    expect(() => writeZip([{ ...one, size: 2 ** 32 }], AT)).toThrow("too large");
  });

  it.each(["../a", "/a", "C:\\a", "a\\..\\b"])("refuses the path %s", async (name) => {
    await expect(readZip(await archive({ [name]: "" }))).rejects.toThrow("a path outside");
  });

  it("refuses an archive that is damaged, or read otherwise than it says", async () => {
    const zip = await archive({ a: "one one one one one" });
    const changed = (at: number, value: number) => {
      const copy = zip.slice();
      copy[at] = value;
      return readZip(copy);
    };
    const at = central(zip);
    await expect(readZip(new Uint8Array(5))).rejects.toThrow("not an archive");
    await expect(readZip(new Uint8Array(50))).rejects.toThrow("no central directory");
    await expect(readZip(zip.slice(3))).rejects.toThrow(ZipError);
    await expect(changed(at, 0)).rejects.toThrow("no entry where one is named");
    await expect(changed(0, 0)).rejects.toThrow("no entry a");
    await expect(changed(6, 1)).rejects.toThrow("encrypted");
    await expect(changed(at + 10, 12)).rejects.toThrow("a method of its own");
    await expect(changed(at + 16, (zip[at + 16] as number) ^ 1)).rejects.toThrow("damaged: a");
    await expect(changed(at + 23, 1)).rejects.toThrow("cut short");
    // The deflated bytes themselves: no stream of them.
    await expect(changed(31, 0xff)).rejects.toThrow("damaged");
    const twice = await archive({ a: "1", b: "2" });
    twice[central(twice) + 47 + 46] = "a".charCodeAt(0);
    await expect(readZip(twice)).rejects.toThrow("two entries a");
  });
});
