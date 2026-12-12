// The course's page, as the mockup's `course-page`: "About the course" of its card in Subjects opens
// it, at `#/subjects/<course ID>`, in the frame of a module's page (PageFrame.tsx) — "‹ Subjects",
// and a swipe from the left edge back. Under it the course's header — its tile, title and line, and
// how many of its grades are connected —, the facts, About the course, its grades as the tiles of
// its card with no Connect — the page tells of the course, and a grade is connected in Subjects or
// on its own page —, which open the grade's module page, which goes back here, and Information. The course's own texts are in its explanation language, the rest in the
// screen's; the focus comes to the page's heading as it opens.
import { useId } from "react";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { coursePageOf } from "./coursePage.ts";
import type { CourseCard } from "./courses.ts";
import { GradeTile } from "./GradeTile.tsx";
import { ModuleTile } from "./ModuleTile.tsx";
import { PageFrame } from "./PageFrame.tsx";

export function CoursePage({
  card,
  onBack,
}: {
  readonly card: CourseCard;
  readonly onBack: () => void;
}) {
  const { language, words } = useLanguage();
  const view = coursePageOf(card, words, language);
  const aboutId = useId();
  const gradesId = useId();
  const infoId = useId();
  return (
    <PageFrame title={view.title} back={words.text("nav.subjects")} onBack={onBack} read="done">
      <div className="nt-mp-col">
        <header className="nt-mp-head">
          <ModuleTile
            moduleId={card.course.courseId}
            title={view.title}
            icon={card.course.icon}
            className="nt-mp-tile"
          />
          <div className="nt-mp-words">
            <h1 tabIndex={-1} className="nt-mp-title" lang={view.language}>
              {view.title}
            </h1>
            <p className="nt-mp-line">{view.line}</p>
            <div className="nt-mp-acts">
              <p className="nt-mp-progress">{view.progress}</p>
            </div>
          </div>
        </header>
        <ul
          className="nt-mp-facts"
          aria-label={words.text("course.facts")}
          data-count={view.facts.length}
        >
          {view.facts.map((fact) => (
            <li key={fact.name} className="nt-mp-fact">
              <span className="nt-mp-cap">{fact.name}</span>
              <b className="nt-mp-fact-value">{fact.value}</b>
              {fact.sub === undefined ? null : <span className="nt-mp-fact-sub">{fact.sub}</span>}
            </li>
          ))}
        </ul>
        {view.description === "" ? null : (
          <section className="nt-mp-sec" aria-labelledby={aboutId}>
            <h2 id={aboutId} className="nt-mp-h">
              {words.text("subjects.course-about")}
            </h2>
            <p className="nt-mp-desc" lang={view.language}>
              {view.description}
            </p>
          </section>
        )}
        <section className="nt-mp-sec" aria-labelledby={gradesId}>
          <h2 id={gradesId} className="nt-mp-h">
            {words.text("course.grades", { count: card.grades.length })}
          </h2>
          <ul className="nt-course-tiles nt-mp-grades">
            {card.grades.map((grade) => (
              <GradeTile key={grade.grade} grade={grade} />
            ))}
          </ul>
        </section>
        <section className="nt-mp-sec" aria-labelledby={infoId}>
          <h2 id={infoId} className="nt-mp-h">
            {words.text("module.info")}
          </h2>
          <dl className="nt-mp-info">
            {view.info.map((row) => (
              <div key={row.name}>
                <dt>{row.name}</dt>
                <dd {...(row.lang === undefined ? {} : { lang: row.lang })}>{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </PageFrame>
  );
}
