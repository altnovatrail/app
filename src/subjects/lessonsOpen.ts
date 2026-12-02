// Whether the lessons are open on a module's card on Home: shut while they are remade, so a
// release's build shows the lesson's tile grey under "Soon". The local build opens them where the
// page's address holds `lessons=open`, so that the stand shows the tile they open to — its ring of
// the lessons passed, the step of this one, All lessons and Continue — before they come back.

/** The lessons are remade: shut in every build. Once they are back, this is true. */
export const LESSONS_OPEN = false;

/** Whether the lesson's tile is open: once the lessons are back, or on the stand by its address. */
export function lessonsOpen(
  search: string = (globalThis as { location?: { search: string } }).location?.search ?? "",
): boolean {
  return (
    LESSONS_OPEN || (import.meta.env.DEV && new URLSearchParams(search).get("lessons") === "open")
  );
}
