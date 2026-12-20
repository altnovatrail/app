// What a module's card says of it: its title as the card's heading, in the language of its texts; a
// line that names that language when it is not the screen's — the module has no translation into
// it, and its texts come in its explanation language —; whether the
// module is available — a module with no current version for the learner is not —; and the mark "in
// order" of a module whose skill graph is a chain. Home and the skill map name their
// modules so, and the section for adults its profile's modules and its progress.
import { Icon } from "../app/Icon.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { nameOf, untranslated } from "./languages.ts";
import type { ModuleCard } from "./modules.ts";

/** The note under a card's line, or a page's, by a globe: the module has no translation into the screen's language. */
export function LanguageNote({
  note,
  className,
}: {
  readonly note: string | undefined;
  readonly className: string;
}) {
  if (note === undefined) return null;
  return (
    <p className={className}>
      <Icon value="language" />
      {note}
    </p>
  );
}

/** The heading of a card, by the ID the card is labelled by, and the lines below it. */
export function CardHeading({ card, id }: { readonly card: ModuleCard; readonly id: string }) {
  const { language, words } = useLanguage();
  const shown = untranslated(card, language);
  return (
    <>
      <h3 id={id} {...(card.language === undefined ? {} : { lang: card.language })}>
        {card.title}
      </h3>
      {shown === undefined ? null : (
        <p>
          {words.text("subjects.explanation-language", {
            language: nameOf(shown, language),
          })}
        </p>
      )}
      {card.sequential === true ? <p>{words.text("subjects.sequential")}</p> : null}
      {card.digest === undefined ? <p>{words.text("subjects.unavailable")}</p> : null}
    </>
  );
}
