// A grade's tile of a course: in the course's card of Subjects and on the course's page alike — its
// number, its count of skills, Connected or Connect, which asks first, its module's tagline, a
// connected grade's squares and counts, and at its foot About the module, to the grade's module page,
// and its skill map, of a grade not connected too.
import { useId } from "react";
import { Icon } from "../app/Icon.tsx";
import { navigate } from "../app/router.ts";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Words } from "../i18n/words.ts";
import { moduleMapRoute } from "../skills/SkillMapScreen.tsx";
import { type Kind, kindOf } from "./audience.ts";
import { ConnectGrade } from "./ConnectGrade.tsx";
import { type CourseCard, type GradeCard, gradeSpan } from "./courses.ts";
import { masteredOf, SkillDots } from "./HomeCard.tsx";
import { iconLook } from "./icons.ts";
import { IconGlyph, iconStyle } from "./ModuleTile.tsx";
import type { ModuleCard } from "./modules.ts";
import { openModulePage } from "./pageRoute.ts";
import { judged } from "./states.ts";

/** The kind of a course, by the module of its first grade with a card: none until it is known. */
export function courseKind(card: CourseCard): Kind | undefined {
  const first = card.grades.find((grade) => grade.card !== undefined)?.card;
  return first === undefined ? undefined : kindOf(first);
}

/** The grades of a course, from the lowest to the highest. */
export function courseGrades(card: CourseCard, words: Words): string {
  const { from, to } = gradeSpan(card.course);
  return from === to
    ? words.text("subjects.grade", { grade: from })
    : words.text("subjects.grades", { from, to });
}

/**
 * A connected grade's progress on its tile: a square for each skill, and how many are mastered and
 * in progress, as the module page says it; shapes while they come.
 */
function GradeProgress({ card }: { readonly card: ModuleCard }) {
  const { words } = useLanguage();
  if (card.counting === true) {
    return (
      <Loading>
        <div className="nt-grade-progress" aria-hidden="true">
          <Sk width="10rem" height="0.5rem" radius="0.125rem" />
          <Sk width="12rem" height="0.8125rem" radius="0.25rem" />
        </div>
      </Loading>
    );
  }
  const counts = card.skills;
  if (counts === undefined || judged(counts) === 0) return null;
  const { mastered, count } = masteredOf(counts);
  const going = counts["in-progress"];
  return (
    <div className="nt-grade-progress">
      <SkillDots counts={counts} />
      <p>
        {going > 0
          ? words.text("module.progress-going", { mastered, count, going })
          : words.text("module.progress", { mastered, count })}
      </p>
    </div>
  );
}

/**
 * A grade's tile of a course: its number, its count of skills, Connected or, where it is given,
 * Connect, at once, the tagline of its module, a connected grade's progress, and at its foot About the module, to the
 * grade's module page, and its skill map — of a grade not connected, its graph with no state.
 */
export function GradeTile({
  grade,
  pending = false,
  onConnect,
}: {
  readonly grade: GradeCard;
  readonly pending?: boolean;
  /** Connect of a grade not connected; none on the course's page, which tells of the course alone. */
  readonly onConnect?: (moduleId: string) => void;
}) {
  const { words } = useLanguage();
  const id = useId();
  const card = grade.card;
  const list = card?.skillList;
  const sub =
    card !== undefined && card.digest === undefined
      ? words.text("subjects.unavailable")
      : list === undefined
        ? ""
        : words.text("subjects.skill-total", { count: list.count });
  const tagline = card?.about?.tagline;
  const look = iconLook(card?.icon);
  return (
    <li className="nt-grade">
      <div className="nt-grade-top">
        {look === undefined ? (
          <span className="nt-course-num" data-off={String(!grade.connected)} aria-hidden="true">
            {grade.grade}
          </span>
        ) : (
          <span
            className="nt-course-num"
            data-off={String(!grade.connected)}
            data-icon=""
            aria-hidden="true"
            style={iconStyle(look)}
          >
            <IconGlyph look={look} />
          </span>
        )}
        <span className="nt-grade-words">
          <span id={id} className="nt-grade-name">
            {words.text("subjects.grade", { grade: grade.grade })}
          </span>
          {sub === "" ? null : <span className="nt-grade-sub">{sub}</span>}
        </span>
        {grade.connected ? (
          <p className="nt-connected-mark nt-course-on">
            <span className="nt-course-on-sign">
              <Icon value="state-mastered" />
            </span>
            {words.text("catalog.is-connected")}
          </p>
        ) : onConnect === undefined ? null : (
          <ConnectGrade grade={grade} pending={pending} describedBy={id} onConnect={onConnect} />
        )}
      </div>
      {tagline === undefined ? null : (
        <p
          className="nt-grade-tag"
          {...(card?.language === undefined ? {} : { lang: card.language })}
        >
          {tagline}
        </p>
      )}
      {grade.connected && card !== undefined ? <GradeProgress card={card} /> : null}
      {card === undefined ? null : (
        <div className="nt-grade-foot">
          {/* The tile's focus comes back here: from its grade's page, and once it is connected. */}
          <button
            type="button"
            className="nt-link nt-icon-text"
            aria-describedby={id}
            data-module={grade.moduleId}
            data-about=""
            {...(grade.connected ? { "data-action": "disconnect" } : {})}
            onClick={() => openModulePage(grade.moduleId)}
          >
            <Icon value="about-course" />
            {words.text("subjects.about")}
          </button>
          {card.digest === undefined ? null : (
            <button
              type="button"
              className="nt-link nt-icon-text"
              aria-describedby={id}
              onClick={() => navigate(moduleMapRoute(grade.moduleId))}
            >
              <Icon value="skill-map" />
              {words.text("skillmap.title")}
            </button>
          )}
        </div>
      )}
    </li>
  );
}
