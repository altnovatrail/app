import { describe, expect, it } from "vitest";
import { WORDS } from "../i18n/words.ts";
import { languageNames, nameOf, noTranslation, untranslated } from "./languages.ts";

const RUSSIAN_ALONE = { explanation: "ru", translations: [] };
const BOTH = { explanation: "de", translations: ["en"] };

describe("a module's languages on its card and page", () => {
  it("names them, the explanation language first, and a tag Intl cannot read by itself", () => {
    expect(languageNames(BOTH, "en")).toBe("German, English");
    expect(nameOf("zz-not-a-tag-!", "en")).toBe("zz-not-a-tag-!");
  });

  it("notes a module with no translation into the screen's language, and none that has it", () => {
    expect(noTranslation(RUSSIAN_ALONE, WORDS.en, "en")).toBe(
      "Explanation language: Russian · no English translation",
    );
    expect(noTranslation(BOTH, WORDS.en, "en")).toBeUndefined();
    expect(
      noTranslation({ explanation: "en-GB", translations: [] }, WORDS.en, "en"),
    ).toBeUndefined();
  });

  it("names on Home the explanation language of a module with none in the screen's, not a translation", () => {
    expect(untranslated({ language: "en", languages: BOTH }, "ru")).toBe("de");
    expect(untranslated({ language: "en", languages: BOTH }, "en")).toBeUndefined();
    // A card with no languages goes by its title's; a card named by an ID, by none.
    expect(untranslated({ language: "ru" }, "en")).toBe("ru");
    expect(untranslated({ language: "en" }, "en")).toBeUndefined();
    expect(untranslated({}, "en")).toBeUndefined();
  });
});
