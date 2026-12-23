// The name of an export's file: the pseudonym made safe for every file system, with a fixed word
// in its place when nothing is left of it, and the day by the clock of the device.

/** What no file system, or not every one, takes in a name: its signs, controls and hidden marks. */
const UNSAFE = /[\p{C}\p{Z}<>:"/\\|?*]+/gu;
/** What a name neither begins nor ends with. */
const EDGE = new Set(["-", "."]);
/** The longest a name of 60 letters may be in the bytes of a file system, which counts to 255. */
const LONGEST = 60;

export function exportName(pseudonym: string | undefined, at: Date): string {
  const letters = [...(pseudonym ?? "account").normalize("NFC").replace(UNSAFE, "-")].slice(
    0,
    LONGEST,
  );
  while (EDGE.has(letters[0] ?? "")) letters.shift();
  while (EDGE.has(letters.at(-1) ?? "")) letters.pop();
  const safe = letters.join("");
  const two = (part: number) => String(part).padStart(2, "0");
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  return `novatrail-${safe === "" ? "profile" : safe}-${day}.zip`;
}
