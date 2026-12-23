// What a learner goes without until the consent asked anew is given, as the mockup's `renew-less-home`,
// `renew-less-ask` and `renew-less-task`: in the place of the camera, or of the field for a question in
// their own words, a button under a lock that says who opens it. At a child's profile it opens a
// window — that a grown-up says yes first, that everything else works, and the grown-up's way to the
// question, past the PIN —; a learner who consents themselves goes to the question at once. While the
// day of the new version has not come there is nothing to answer yet: the line alone says so.
import { useState } from "react";
import { AskDialog } from "../adults/AskDialog.tsx";
import { Icon } from "../app/Icon.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { useLearner } from "./AccountGate.tsx";
import { type Closed, closedOf } from "./renewal.ts";

/** What the profile chosen goes without; none outside the gate, as in a screen's own test. */
export function useClosed(what: "photos" | "questions"): Closed | undefined {
  return closedOf(useLearner()?.learner, what);
}

/** The line in the place of what is closed: who opens it, or that they are asked soon. */
export function closedLine<W extends "photos" | "questions">(closed: Closed, what: W) {
  if (!closed.asked) return `closed.${what}-soon` as const;
  return closed.by === "own" ? (`closed.${what}-own` as const) : (`closed.${what}` as const);
}

/** The way to the answer: a button, and past it, at a child's, the window for a grown-up. */
export function AskOpen({
  closed,
  className,
  words: said,
}: {
  readonly closed: Closed;
  readonly className: string;
  /** Its words: the way to the answer by default, or the line of what is closed. */
  readonly words?: "closed.questions" | "closed.questions-own";
}) {
  const { words } = useLanguage();
  const chosen = useLearner();
  const [open, setOpen] = useState(false);
  if (!closed.asked || chosen?.answerRenewal === undefined) return null;
  const answer = chosen.answerRenewal;
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => (closed.by === "own" ? answer() : setOpen(true))}
      >
        <Icon value="pin-lock" />
        <span>{words.text(said ?? (closed.by === "own" ? "closed.answer" : "closed.ask"))}</span>
      </button>
      {open ? (
        <AskDialog
          title={words.text("closed.title")}
          line={words.text("closed.line")}
          actions={[
            {
              label: words.text("closed.grown-up"),
              tone: "main",
              onPress: () => {
                setOpen(false);
                answer();
              },
            },
          ]}
          onCancel={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

/** In the place of the tutor's field: the button with its line, or before the day the line alone. */
export function QuestionsClosed({ closed }: { readonly closed: Closed }) {
  const { words } = useLanguage();
  const line = closedLine(closed, "questions");
  if (line === "closed.questions-soon") {
    return <p className="nt-ask-closed">{words.text(line)}</p>;
  }
  return <AskOpen closed={closed} className="nt-ask-closed" words={line} />;
}
