// What the course's page says of a course, in the screen's words but for the course's own texts: its
// header — a line of its subject, grades, kinds and explanation language, and how many of its grades
// are connected —, the facts — grades, skills, whom it is for, language —, and Information — its ID,
// version, grades and explanation language. All of it is the course's, as ListCourses gives it, and
// its grades' cards, which Subjects has read: the page reads nothing of its own. The authors and the
// license are each grade's module's, on its page. No DOM.
import { languageName } from "../i18n/intl.ts";
import type { Language } from "../i18n/language.ts";
import type { Words } from "../i18n/words.ts";
import { agesOf, kindOf, othersOf, subjectOf } from "./audience.ts";
import { type CourseCard, gradeSpan } from "./courses.ts";
import type { PageFact, PageInfo } from "./modulePage.ts";

export interface CoursePageView {
  readonly title: string;
  /** The course's explanation language, the `lang` of its texts. */
  readonly language: string;
  readonly description: string;
  readonly line: string;
  readonly progress: string;
  readonly facts: readonly PageFact[];
  readonly info: readonly PageInfo[];
}

/** A language's name in the screen's language; a tag Intl cannot read stands for itself. */
function nameOf(tag: string, language: Language): string {
  try {
    return languageName(language, tag);
  } catch {
    return tag;
  }
}

/** The page of a course, from its card. */
export function coursePageOf(card: CourseCard, words: Words, language: Language): CoursePageView {
  const { course, grades } = card;
  const { from, to } = gradeSpan(course);
  const span =
    from === to
      ? words.text("subjects.grade", { grade: from })
      : words.text("subjects.grades", { from, to });
  const cards = grades.flatMap((grade) => (grade.card === undefined ? [] : [grade.card]));
  const first = cards[0];
  const kind = first === undefined ? undefined : kindOf(first);
  const kindWord =
    kind === undefined
      ? undefined
      : kind === "sheet"
        ? words.text("home.sheet")
        : kind === "rubric"
          ? words.text("skill-state.feedback-by-criteria")
          : words.text(kind === "sequential" ? "home.sequential" : "home.adaptive");
  const line = [
    subjectOf(course.subject, words),
    span,
    ...(kindWord === undefined ? [] : [kindWord]),
    ...(course.evolving ? [words.text("home.evolving")] : []),
    nameOf(course.language, language),
  ].join(" · ");
  const facts: PageFact[] = [
    {
      name: words.text("course.fact-grades"),
      value: String(grades.length),
      sub: words.text("course.fact-grades-sub"),
    },
  ];
  // The skills of the grades, once every grade's list has come.
  const lists = grades.map((grade) => grade.card?.skillList);
  if (lists.every((list) => list !== undefined)) {
    facts.push({
      name: words.text("module.fact-skills"),
      value: String(lists.reduce((sum, list) => sum + (list?.count ?? 0), 0)),
      sub: words.text("course.fact-skills-sub", { count: grades.length }),
    });
  }
  // Whom it is for: its grades, as a module that names them says it, and under them the age groups
  // beyond the youngest, once a grade's card has come.
  const others = first?.about === undefined ? undefined : othersOf(agesOf(first.about), words);
  facts.push({
    name: words.text("module.fact-for"),
    value: span,
    ...(others === undefined ? {} : { sub: others }),
  });
  facts.push({
    name: words.text("module.fact-language"),
    value: (course.language.split("-")[0] ?? course.language).toUpperCase(),
    sub: nameOf(course.language, language),
  });
  return {
    title: course.title,
    language: course.language,
    description: course.description,
    line,
    progress: words.text("course.connected", {
      connected: grades.filter((grade) => grade.connected).length,
      count: grades.length,
    }),
    facts,
    info: [
      { name: words.text("subjects.about-course"), value: course.courseId, lang: "en" },
      { name: words.text("subjects.about-version"), value: course.version },
      { name: words.text("subjects.about-grades"), value: span },
      { name: words.text("subjects.about-language"), value: nameOf(course.language, language) },
    ],
  };
}
