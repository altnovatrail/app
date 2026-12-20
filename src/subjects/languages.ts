// How a module's card and page name its languages: its explanation language and its translations,
// by name in the screen's language, and the note of a module with no translation into the screen's
// language, whose texts come in its explanation language. No DOM.
import { languageName } from "../i18n/intl.ts";
import type { Language } from "../i18n/language.ts";
import type { Words } from "../i18n/words.ts";
import type { ModuleLanguages } from "./modules.ts";

/** Whether a language tag is the screen's language, by its primary subtag. */
export function isScreenLanguage(tag: string, language: Language): boolean {
  return tag.split("-")[0]?.toLowerCase() === language;
}

/** A language's name in the screen's language; a tag Intl cannot read stands for itself. */
export function nameOf(tag: string, language: Language): string {
  try {
    return languageName(language, tag);
  } catch {
    return tag;
  }
}

/** A module's languages by name, its explanation language first: "English, Russian". */
export function languageNames(languages: ModuleLanguages, language: Language): string {
  return [languages.explanation, ...languages.translations]
    .map((tag) => nameOf(tag, language))
    .join(", ");
}

/**
 * The explanation language a module's card on Home names, of a module with no translation into the
 * screen's language: none for one that has the screen's. A card with no languages, named by an ID,
 * goes by the language of its title.
 */
export function untranslated(
  card: { readonly language?: string; readonly languages?: ModuleLanguages },
  language: Language,
): string | undefined {
  const tags =
    card.languages === undefined
      ? card.language === undefined
        ? []
        : [card.language]
      : [card.languages.explanation, ...card.languages.translations];
  if (tags.length === 0 || tags.some((tag) => isScreenLanguage(tag, language))) return undefined;
  return card.languages?.explanation ?? card.language;
}

/**
 * What a module's card and page say of a module with no translation into the screen's language,
 * whose texts come in its explanation language: "Explanation language: Russian · no English
 * translation"; none for one that has the screen's language.
 */
export function noTranslation(
  languages: ModuleLanguages,
  words: Words,
  language: Language,
): string | undefined {
  if (
    [languages.explanation, ...languages.translations].some((tag) =>
      isScreenLanguage(tag, language),
    )
  )
    return undefined;
  return words.text("subjects.no-translation", {
    language: nameOf(languages.explanation, language),
    screen: nameOf(language, language),
  });
}
