// What a module is, in the screen's words, as Subjects and the module page say it: its subject,
// whom it is for — its grades where it names them, else its age categories — and its kind. No DOM.
import { plainList } from "../i18n/intl.ts";
import type { Language } from "../i18n/language.ts";
import type { Words } from "../i18n/words.ts";
import type { ModuleAbout, ModuleCard } from "./modules.ts";

/** The age groups a learner tells apart, from the youngest: a teenager's two categories are one. */
export const AGES = ["under-13", "teen", "adult"] as const;

export type Age = (typeof AGES)[number];

/** The age groups of a module's categories, from the youngest. */
export function agesOf(about: ModuleAbout): Age[] {
  const ages = new Set(
    about.ageCategories.map((category) =>
      category === "under_13" ? "under-13" : category === "adult" ? "adult" : "teen",
    ),
  );
  return AGES.filter((age) => ages.has(age));
}

/**
 * Age groups in a row: "Under 13, 13–17, Grown-ups", «До 13 лет, 13–17 лет, взрослые». A list in
 * Russian is one phrase, so only its first word has a capital.
 */
export function agesList(ages: readonly Age[], words: Words, language: Language): string {
  const names = ages.map((age) => words.text(`subjects.age-${age}`));
  return plainList(
    language === "ru"
      ? names.map((name, i) => (i === 0 ? name : name.charAt(0).toLowerCase() + name.slice(1)))
      : names,
  );
}

/**
 * The age groups beyond the youngest, as the line under whom a module is for: "and 13–17", "and
 * grown-ups", "13–17 and grown-ups"; none where there is none. The youngest stands for itself, or
 * the module's grades stand for it.
 */
export function othersOf(ages: readonly Age[], words: Words): string | undefined {
  const rest = ages.slice(1);
  return rest.length === 0
    ? undefined
    : words.text(`module.also-${rest.join("-") as "teen" | "adult" | "teen-adult"}`);
}

/** A module's grades, from the lowest: "Grade 3", "Grades 1–6", "Grades 1, 3"; none without them. */
export function gradesOf(about: ModuleAbout, words: Words): string | undefined {
  const grades = [...new Set(about.grades)].sort((a, b) => a - b);
  const first = grades[0];
  const last = grades[grades.length - 1];
  if (first === undefined || last === undefined) return undefined;
  if (grades.length === 1) return words.text("subjects.grade", { grade: first });
  if (last - first === grades.length - 1) {
    return words.text("subjects.grades", { from: first, to: last });
  }
  return words.text("subjects.grade-list", {
    list: plainList(grades.map(String)),
  });
}

/** Whom a module is for: its grades where it names them, else its age categories. */
export function audienceOf(about: ModuleAbout, words: Words, language: Language): string {
  const grades = gradesOf(about, words);
  if (grades !== undefined) return grades;
  const ages = agesOf(about);
  if (ages.length === AGES.length) return words.text("subjects.age-any");
  return agesList(ages, words, language);
}

/** A subject's word; a code this build does not know stands for itself. */
export function subjectOf(subject: string, words: Words): string {
  return subject === "mathematics" || subject === "physics" || subject === "writing"
    ? words.text(`subjects.subject-${subject}`)
    : subject;
}

/** The kind of a module or a course, as its pill shows it. */
export type Kind = "adaptive" | "sheet" | "sequential";

/** The kind of a module, once its graph has come: on a sheet, in order or adaptive. */
export function kindOf(card: ModuleCard): Kind | undefined {
  if (card.sheet === true) return "sheet";
  if (card.skillList === undefined) return undefined;
  return card.sequential === true ? "sequential" : "adaptive";
}
