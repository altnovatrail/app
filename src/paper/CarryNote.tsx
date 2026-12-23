// A task begun on another device, as the mockup's `carry`: over the row the line that its work is on
// its way, that it is here, or that it did not come, with Try again and the way on without it; and
// on the sheet, while it is on its way, the shapes of the lines to come.
import type { CanvasElement } from "@altnovatrail/spec/canvas";
import { type RefObject, useEffect, useRef } from "react";
import { failureText } from "../api/words.ts";
import { Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Carry } from "../works/useCarry.ts";
import { cardOf } from "./aside.ts";

export function CarryNote({ carry }: { readonly carry: Carry }) {
  const { words } = useLanguage();
  if (carry.status !== "failed") {
    return (
      <p role="status" className="nt-carry nt-glass">
        {words.text(carry.status === "loading" ? "carry.loading" : "carry.here")}
      </p>
    );
  }
  const { failure, held } = carry;
  return (
    <div className="nt-carry nt-glass" data-status="failed">
      <p role="alert">
        <strong>
          {failure.kind === "offline"
            ? words.text("works.no-connection")
            : failureText(failure, words)}
        </strong>{" "}
        {words.text("carry.failed")}
      </p>
      <div className="nt-carry-ways">
        <button type="button" className="nt-carry-main" onClick={carry.onRetry}>
          {words.text("common.retry")}
        </button>
        <button type="button" onClick={carry.onWithout}>
          {words.text(held ? "carry.go-on" : "carry.clean")}
        </button>
      </div>
    </div>
  );
}

/** Between the task's paper and the first of the lines, and the least before the note, px. */
const UNDER = 16;
const OVER = 8;
/** How long the paper stands still before the lines come under it, ms. */
const STILL_MS = 250;

/**
 * The shapes of the lines on their way, where a learner writes: on the sheet, under the task's paper
 * and over the note. A paper so tall leaves room for fewer, or for none.
 */
export function CarryLines({ sheet }: { readonly sheet: RefObject<CanvasElement | null> }) {
  const lines = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    let under: number | undefined;
    let since = 0;
    let laid = false;
    // The paper grows as its picture and a widget on it come: the lines wait until it stands still.
    const look = (now: number) => {
      frame = requestAnimationFrame(look);
      const box = lines.current;
      const paper = sheet.current === null ? undefined : cardOf(sheet.current);
      const note = document.querySelector(".nt-carry")?.getBoundingClientRect();
      const area = box?.offsetParent?.getBoundingClientRect();
      if (box === null || paper === undefined || note === undefined || area === undefined) return;
      if (paper.bottom !== under) {
        under = paper.bottom;
        since = now;
        laid = false;
        for (const line of box.children) line.removeAttribute("data-fits");
      }
      if (laid || now - since < STILL_MS) return;
      laid = true;
      box.style.setProperty("--nt-carry-under", `${under - area.top + UNDER}px`);
      for (const line of box.children) {
        const fits = line.getBoundingClientRect().bottom <= note.top - OVER;
        line.toggleAttribute("data-fits", fits);
      }
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [sheet]);
  return (
    <div className="nt-carry-lines" aria-hidden="true" ref={lines}>
      <Sk height="100%" />
      <Sk height="100%" />
      <Sk height="100%" />
    </div>
  );
}
