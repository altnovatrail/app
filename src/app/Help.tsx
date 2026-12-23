// Help, which the profile's menu opens in its own place, outside the grown-ups' PIN. An adult's:
// the tutor is an AI and what it checks, and what to do when it read the work wrongly; the name is
// made up, so no real names go into the work — and the three texts of the app itself: Privacy
// Policy and Terms of Use, each a sheet over the screen whose foot leads to its page, and the page
// Accessibility; no helpline, as an adult has Report a problem. A learner's under 18, as the
// mockup's `later-help`, in words for a child: who the tutor is, where to turn when something makes
// them sad or scared — a grown-up they trust, then the helplines of their country by name and number,
// as text and no link, and the emergency number —, and that their name here is made up. A country
// with no helpline in the list names no number: the grown-up helps to find one.
// Both lead to the page on how to use the tutor safely, which every learner must find.

import type { Ref } from "react";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { Phrase } from "../i18n/Phrase.tsx";
import { ACCESSIBILITY, type LegalPage } from "../legal/LegalPages.tsx";
import { ReadAloud } from "../voice/ReadAloud.tsx";
import { spokenNumber } from "../voice/spoken.ts";
import { helplinesOf } from "./helplines.ts";

/** The pages Help leads to, in the mockup's order, each by the words of its name. */
const PAGES = [
  ["privacy-policy", "legal.privacy-policy"],
  ["terms-of-use", "legal.terms-of-use"],
  [ACCESSIBILITY, "legal.accessibility"],
] as const satisfies readonly (readonly [LegalPage, string])[];

/**
 * Where a child turns when something makes them sad or scared, with "Read aloud", which says each
 * number digit by digit and leaves the names out: a voice of another language garbles them.
 */
function WhereToTurn({ country }: { readonly country: string }) {
  const { language, words } = useLanguage();
  const found = helplinesOf(country);
  const lines = found?.lines ?? [];
  const asks = language === "en" ? undefined : lines.find((line) => line.interpreter === true);
  const turn = words.text(found === undefined ? "help.child-turn-none" : "help.child-turn");
  const said = [
    `${words.text("help.child-sad")}.`,
    found === undefined ? `${turn}.` : turn,
    ...lines.map((line) => `${spokenNumber(line.number, language)}.`),
    ...(asks === undefined
      ? []
      : [
          `${words.text("help.child-interpreter-said", { number: spokenNumber(asks.number, language) })}.`,
        ]),
    found === undefined
      ? `${words.text("help.child-danger-none")}.`
      : `${words.text("help.child-danger", { number: spokenNumber(found.emergency, language) })}.`,
  ];
  return (
    <div className="nt-help-item nt-help-turn">
      <div className="nt-help-turn-head">
        <b>{words.text("help.child-sad")}</b>
        <ReadAloud phrases={said.map((text) => ({ text, language }))} language={language} />
      </div>
      <span>{turn}</span>
      {found === undefined ? null : (
        <ul className="nt-help-lines">
          {lines.map((line) => (
            <li key={line.number}>
              <bdi dir="ltr" className="nt-help-number">
                {line.number}
              </bdi>
              <span lang={line.language}>{line.name}</span>
            </li>
          ))}
        </ul>
      )}
      {asks === undefined ? null : (
        <span>
          <Phrase id="help.child-interpreter" values={{ number: asks.number }} />
        </span>
      )}
      <span className="nt-help-danger">
        {found === undefined ? (
          words.text("help.child-danger-none")
        ) : (
          <Phrase
            id="help.child-danger"
            values={{ number: <b className="nt-help-emergency">{found.emergency}</b> }}
          />
        )}
      </span>
    </div>
  );
}

/**
 * What Help says, its heading the one `heading` names, so that the menu can take the focus to it;
 * a page pressed goes to `onPage`, and the one on the tutor to `onTutor`, each of which closes the
 * menu first. A learner under 18 has a child's, by the country of their profile.
 */
export function HelpView({
  heading,
  child,
  onPage,
  onTutor,
}: {
  readonly heading?: Ref<HTMLHeadingElement>;
  /** The country of a learner under 18; none for an adult. */
  readonly child?: { readonly country: string } | undefined;
  readonly onPage: (page: LegalPage) => void;
  readonly onTutor: () => void;
}) {
  const { words } = useLanguage();
  const safely = (
    <button type="button" className="nt-link nt-help-safely" onClick={onTutor}>
      {words.text("tutor.title")}
    </button>
  );
  if (child !== undefined) {
    return (
      <div className="nt-help">
        <h2 ref={heading} tabIndex={-1}>
          {words.text("icon.help")}
        </h2>
        <p className="nt-help-item">
          <b>{words.text("help.child-ai")}</b>
          <span>{words.text("help.child-ai-text")}</span>
        </p>
        <WhereToTurn country={child.country} />
        <p className="nt-help-item">
          <b>{words.text("help.child-name")}</b>
          <span>{words.text("help.child-name-text")}</span>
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
