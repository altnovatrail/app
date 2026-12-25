// A reload or a closed tab would lose what an adult changed in Settings and api has not kept: until
// it has, the browser asks in its own words. Each that holds the tab lets it go once.
let holds = 0;

const ask = (event: BeforeUnloadEvent) => event.preventDefault();

/** Holds the tab, or lets go of one hold; the browser asks while there is any. */
export function holdTab(held: boolean): void {
  holds += held ? 1 : -1;
  if (holds > 0) window.addEventListener("beforeunload", ask);
  else window.removeEventListener("beforeunload", ask);
}
