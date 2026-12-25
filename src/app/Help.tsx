// Help, which the profile's menu opens in its own place, outside the grown-ups' PIN. An adult's:
// the tutor is an AI and what it checks, and what to do when it read the work wrongly; the name is
// made up, so no real names go into the work — and the three texts of the app itself: Privacy
// Policy and Terms of Use, each a sheet over the screen whose foot leads to its page, and the page
// Accessibility; no helpline, as an adult has Report a problem. A learner's under 18, as the
// mockup's `later-help`, in words for a child: who the tutor is, to tell a grown-up they trust when
// something makes them sad or scared, that their name here is made up, and to show a grown-up a task
// that seems wrong: a child writes to nobody.
// Both lead to the page on how to use the tutor safely, which every learner must find.

import type { Ref } from "react";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { ACCESSIBILITY, type LegalPage } from "../legal/LegalPages.tsx";
import { ReadAloud } from "../voice/ReadAloud.tsx";

/** The pages Help leads to, in the mockup's order, each by the words of its name. */
const PAGES = [
  ["privacy-policy", "legal.privacy-policy"],
  ["terms-of-use", "legal.terms-of-use"],
  [ACCESSIBILITY, "legal.accessibility"],
] as const satisfies readonly (readonly [LegalPage, string])[];

/** Whom a child tells when something makes them sad or scared, with "Read aloud". */
function WhereToTurn() {
  const { language, words } = useLanguage();
  const said = [words.text("help.child-sad"), words.text("help.child-turn")];
  return (
    <div className="nt-help-item nt-help-turn">
      <div className="nt-help-turn-head">
        <b>{said[0]}</b>
        <ReadAloud
          phrases={said.map((text) => ({ text: `${text}.`, language }))}
          language={language}
        />
      </div>
      <span>{said[1]}</span>
    </div>
  );
}

/**
 * What Help says, its heading the one `heading` names, so that the menu can take the focus to it;
 * a page pressed goes to `onPage`, and the one on the tutor to `onTutor`, each of which closes the
 * menu first. A learner under 18 has a child's.
 */
export function HelpView({
  heading,
  child,
  onPage,
  onTutor,
}: {
  readonly heading?: Ref<HTMLHeadingElement>;
  /** Whether the learner is under 18. */
  readonly child: boolean;
  readonly onPage: (page: LegalPage) => void;
  readonly onTutor: () => void;
}) {
  const { words } = useLanguage();
  const safely = (
    <button type="button" className="nt-link nt-help-safely" onClick={onTutor}>
      {words.text("tutor.title")}
    </button>
  );
  if (child) {
    return (
      <div className="nt-help">
        <h2 ref={heading} tabIndex={-1}>
          {words.text("icon.help")}
        </h2>
        <p className="nt-help-item">
          <b>{words.text("help.child-ai")}</b>
          <span>{words.text("help.child-ai-text")}</span>
        </p>
        <WhereToTurn />
        <p className="nt-help-item">
          <b>{words.text("help.child-name")}</b>
          <span>{words.text("help.child-name-text")}</span>
        </p>
        <p className="nt-help-item">
          <b>{words.text("help.child-wrong")}</b>
          <span>{words.text("help.child-wrong-text")}</span>
        </p>
        <div className="nt-help-pages">{safely}</div>
      </div>
    );
  }
  return (
    <div className="nt-help">
      <h2 ref={heading} tabIndex={-1}>
        {words.text("icon.help")}
      </h2>
      <p className="nt-help-item">
        <b>{words.text("help.ai")}</b>
        <span>{words.text("help.ai-text")}</span>
      </p>
      <p className="nt-help-item">
        <b>{words.text("help.name")}</b>
        <span>{words.text("help.name-text")}</span>
      </p>
      <div className="nt-help-pages">
        {safely}
        {PAGES.map(([page, key]) => (
          <button key={page} type="button" className="nt-link" onClick={() => onPage(page)}>
            {words.text(key)}
          </button>
        ))}
      </div>
    </div>
  );
}
