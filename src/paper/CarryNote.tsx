// A task begun on another device, as the mockup's `carry`: over the row the line that its work is on
// its way, that it is here, or that it did not come, with Try again and the way on without it; and
// on the sheet, while it is on its way, the shapes of the lines to come.
import { failureText } from "../api/words.ts";
import { Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Carry } from "../works/useCarry.ts";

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

/** The shapes of the lines on their way, where they will come on the sheet. */
export function CarryLines() {
  return (
    <div className="nt-carry-lines" aria-hidden="true">
      <Sk height="100%" />
      <Sk height="100%" />
      <Sk height="100%" />
    </div>
  );
}
