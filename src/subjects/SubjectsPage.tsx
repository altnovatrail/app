// Subjects, a place of the row of places: the catalog of the server, as the
// mockup's `subjects`. The modules connected to the profile come first, by their count, the others
// below, "More on this server"; each list is in the order of the screen's language, and the focus
// goes with a card to its new place. A card says what its module is: its title in its own
// explanation language; a line of its subject, whom it is for, its kind and, when it is not the
// screen's, its explanation language; its skills, three by name and the rest in a pop-over by tier;
// on a connected one a square for each skill in its state's colour, as Home's card, its counts, the
// mark "Connected" and its skill map; on another, Connect and how many skills it has. "About the
// module" in its bottom row opens the module page (ModulePage.tsx), at `#/subjects/<module ID>`,
// and nothing else on the card does: the page is where a module is disconnected. A course is one
// card across the width, first in the list of its grades connected, or else among the others: its
// kind, its mark Evolving where AI runs it, its subject, grades and how many are connected, About
// the course, what it is, and a row a grade — its version and skills, "Connected" on a connected
// one, Connect on another, which asks first in a pop-over of what the grade teaches, and ⓘ, which
// opens the grade's module page.
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import type { Failure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { PopOver } from "../app/PopOver.tsx";
import { navigate, redirect, SUBJECTS } from "../app/router.ts";
import { Screen } from "../app/Screen.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { ReadFailed } from "../boot/Screens.tsx";
import { collator, listFormat } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Language } from "../i18n/language.ts";
import type { Words } from "../i18n/words.ts";
import { usePackages } from "../packages/PackagesContext.tsx";
import { moduleMapRoute } from "../skills/SkillMapScreen.tsx";
import type { Device } from "../storage/device.ts";
import { audienceOf, kindOf, subjectOf } from "./audience.ts";
import { isScreenLanguage, nameOf } from "./CardHeading.tsx";
import type { CourseInfo } from "./courses.ts";
import { type CourseCard, gradeSpan, grouped } from "./courses.ts";
import { KindMark, masteredOf, SkillDots, Sparkle } from "./HomeCard.tsx";
import { ModulePage } from "./ModulePage.tsx";
import { ModuleTile } from "./ModuleTile.tsx";
import { byTitle, type ModuleCard, type SkillList } from "./modules.ts";
import { closeModulePage, forgetOpener, openModulePage } from "./pageRoute.ts";
import { judged } from "./states.ts";
import { useModulePage } from "./useModulePage.ts";
import { type CardAction, useModules } from "./useModules.ts";
import { useSolve } from "./useSolve.tsx";

/** How many skills a card names before the chip of the rest. */
const NAMED = 3;

/** The line under a card's title: its subject, whom it is for, its kind, its language. */
function lineOf(card: ModuleCard, words: Words, language: Language): string {
  const parts: string[] = [];
  if (card.about !== undefined) {
    parts.push(subjectOf(card.about.subject, words), audienceOf(card.about, words, language));
  }
  const kind = kindOf(card, words);
  if (kind !== undefined) parts.push(kind);
  if (card.language !== undefined && !isScreenLanguage(card.language, language)) {
    parts.push(words.text("subjects.in-language", { language: nameOf(card.language, language) }));
  }
  return parts.join(" · ");
}

/** The skills of a module by tier, in a pop-over from the chip of the rest. */
function AllSkills({
  card,
  list,
  own,
  describedBy,
}: {
  readonly card: ModuleCard;
  readonly list: SkillList;
  readonly own: boolean;
  readonly describedBy: string;
}) {
  const { words } = useLanguage();
  const lang = card.language === undefined ? {} : { lang: card.language };
  const rest = list.count - NAMED;
  return (
    <PopOver
      label={words.text("subjects.skills-head", { count: list.count })}
      caption={
        // The chip of 28 in a button of the target's 44.
        <span className="nt-skill-chip">
          {rest > 0 ? words.text("subjects.skills-more", { count: rest }) : null}
          <Icon value="menu-open" />
        </span>
      }
      buttonLabel={
        rest > 0
          ? words.text("subjects.skills-more", { count: rest })
          : words.text("subjects.skills-head", { count: list.count })
      }
      className="nt-skill-more"
      describedBy={describedBy}
      popClassName="nt-skills-pop"
    >
      {(close) => (
        <>
          <h2 className="nt-pop-heading">
            {words.text("subjects.skills-head", { count: list.count })}
          </h2>
          {list.tiers.map((tier) => (
            <section key={tier.tier ?? "none"} className="nt-skill-tier">
              {tier.tier === undefined ? null : (
                <h3 {...(tier.name === undefined ? {} : lang)}>
                  {tier.name ?? words.text("subjects.tier", { tier: tier.tier })}
                </h3>
              )}
              <ul className="nt-skill-chips" {...lang}>
                {tier.skills.map((skill) => (
                  <li key={skill} className="nt-skill-chip">
                    {skill}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {own && card.digest !== undefined ? (
            <button
              type="button"
              className="nt-link nt-icon-text nt-skills-map"
              onClick={() => {
                close();
                navigate(moduleMapRoute(card.moduleId));
              }}
            >
              <Icon value="skill-map" />
              {words.text("subjects.open-map")}
            </button>
          ) : null}
        </>
      )}
    </PopOver>
  );
}

/** A connected module's progress: a square for each skill, and its counts; shapes while they come. */
function Progress({ card }: { readonly card: ModuleCard }) {
  const { words } = useLanguage();
  if (card.counting === true) {
    return (
      <Loading>
        <div className="nt-catalog-progress" aria-hidden="true">
          <Sk width="12rem" height="0.5rem" radius="0.125rem" />
          <Sk width="9rem" height="0.8125rem" radius="0.25rem" />
        </div>
      </Loading>
    );
  }
  const counts = card.skills;
  if (counts === undefined) return null;
  const verdicts = judged(counts);
  const parts =
    verdicts === 0
      ? [words.text("subjects.rubric", { count: counts["feedback-by-criteria"] })]
      : [
          words.text("subjects.mastered", masteredOf(counts)),
          ...(counts["in-progress"] > 0
            ? [words.text("subjects.in-progress", { count: counts["in-progress"] })]
            : []),
        ];
  return (
    <div className="nt-catalog-progress">
      <SkillDots counts={counts} />
      <p>{parts.join(" · ")}</p>
    </div>
  );
}

/** A module's card of the catalog, its buttons described by its title. */
function Card({
  card,
  action,
  pending,
  onConnect,
}: {
  readonly card: ModuleCard;
  readonly action: CardAction;
  readonly pending: boolean;
  /** Connect, on a card of a module not connected. */
  readonly onConnect?: (moduleId: string) => void;
}) {
  const { language, words } = useLanguage();
  const id = useId();
  const own = action === "disconnect";
  const list = card.skillList;
  const line = lineOf(card, words, language);
  const lang = card.language === undefined ? {} : { lang: card.language };
  return (
    <li className="nt-card nt-module nt-catalog-card">
      <article aria-labelledby={id}>
        <div className="nt-module-head">
          <ModuleTile moduleId={card.moduleId} title={card.title} />
          <div className="nt-catalog-name">
            <h3 id={id} {...lang}>
              {card.title}
            </h3>
            {line === "" ? null : <p>{line}</p>}
            {card.digest === undefined ? <p>{words.text("subjects.unavailable")}</p> : null}
          </div>
        </div>
        {list === undefined || list.count === 0 ? null : (
          <div className="nt-catalog-skills">
            <p className="nt-catalog-caps">
              {words.text("subjects.skills-head", { count: list.count })}
            </p>
            <ul className="nt-skill-chips">
              {list.tiers
                .flatMap((tier) => tier.skills)
                .slice(0, NAMED)
                .map((skill) => (
                  <li key={skill} className="nt-skill-chip" {...lang}>
                    {skill}
                  </li>
                ))}
              {list.count > NAMED ? (
                <li>
                  <AllSkills card={card} list={list} own={own} describedBy={id} />
                </li>
              ) : null}
            </ul>
          </div>
        )}
        {own ? <Progress card={card} /> : null}
        <div className="nt-catalog-foot">
          {own ? (
            <p className="nt-connected-mark">
              <Icon value="state-mastered" />
              {words.text("catalog.is-connected")}
            </p>
          ) : (
            // Not disabled while a press is under way: a disabled button would drop the focus.
            <button
              type="button"
              className="nt-icon-text"
              aria-describedby={id}
              aria-disabled={pending}
              data-module={card.moduleId}
              data-action={action}
              onClick={() => {
                if (!pending) onConnect?.(card.moduleId);
              }}
            >
              <Icon value="add" />
              {words.text("subjects.connect")}
            </button>
          )}
          {!own && list !== undefined && list.count > 0 ? (
            <p className="nt-catalog-count">
              {words.text("subjects.skill-total", { count: list.count })}
            </p>
          ) : null}
          <span className="nt-catalog-ways">
            {/* The card's focus comes back here: from its page, and once it is connected. */}
            <button
              type="button"
              className="nt-link nt-icon-text"
              aria-describedby={id}
              data-module={card.moduleId}
              data-about=""
              {...(own ? { "data-action": "disconnect" } : {})}
              onClick={() => openModulePage(card.moduleId)}
            >
              <Icon value="about-course" />
              {words.text("subjects.about")}
            </button>
            {/* A module connected with a current version has its map. */}
            {own && card.digest !== undefined ? (
              <button
                type="button"
                className="nt-link nt-icon-text"
                aria-describedby={id}
                onClick={() => navigate(moduleMapRoute(card.moduleId))}
              >
                <Icon value="skill-map" />
                {words.text("skillmap.title")}
              </button>
            ) : null}
          </span>
        </div>
      </article>
    </li>
  );
}

/** The kind of a course, by the module of its first grade with a card: none until it is known. */
function courseKind(card: CourseCard): "sheet" | "rubric" | "sequential" | "adaptive" | undefined {
  const first = card.grades.find((grade) => grade.card !== undefined)?.card;
  if (first === undefined) return undefined;
  if (first.sheet === true) return "sheet";
  if (first.skillList === undefined) return undefined;
  if (first.skillList.rubric) return "rubric";
  return first.sequential === true ? "sequential" : "adaptive";
}

/** About the course: its ID, version, grades and explanation language. */
function CourseAbout({
  card,
  describedBy,
}: {
  readonly card: CourseCard;
  readonly describedBy: string;
}) {
  const { language, words } = useLanguage();
  const { course } = card;
  const facts: [string, ReactNode][] = [
    [
      words.text("subjects.about-course"),
      <span key="id" lang="en">
        {course.courseId}
      </span>,
    ],
    [words.text("subjects.about-version"), course.version],
    [words.text("subjects.about-grades"), gradesOf(card, words)],
    [words.text("subjects.about-language"), nameOf(course.language, language)],
  ];
  return (
    <PopOver
      label={words.text("subjects.course-about")}
      icon="about-course"
      describedBy={describedBy}
      popClassName="nt-about-pop"
    >
      <h2 className="nt-pop-heading">{words.text("subjects.course-about")}</h2>
      <dl className="nt-facts">
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </PopOver>
  );
}

/** The grades of a course, from the lowest to the highest. */
function gradesOf(card: CourseCard, words: Words): string {
  const { from, to } = gradeSpan(card.course);
  return from === to
    ? words.text("subjects.grade", { grade: from })
    : words.text("subjects.grades", { from, to });
}

/**
 * Connect of a grade not connected, and its pop-over: the grade, the course, what it teaches, that
 * AI writes its tasks where it does, its version, authors and license, then Connect and Not now.
 */
function ConnectGrade({
  course,
  grade,
  pending,
  describedBy,
  onConnect,
}: {
  /** The ID of the row's name, which describes the button. */
  readonly describedBy: string;
  readonly course: CourseCard["course"];
  readonly grade: CourseCard["grades"][number];
  readonly pending: boolean;
  readonly onConnect: (moduleId: string) => void;
}) {
  const { language, words } = useLanguage();
  const name = words.text("subjects.connect-grade", { grade: grade.grade });
  const list = grade.card?.skillList;
  const about = grade.card?.about;
  return (
    <PopOver
      label={name}
      describedBy={describedBy}
      caption={
        <>
          <Icon value="add" />
          {words.text("subjects.connect")}
        </>
      }
      className="nt-icon-text nt-course-connect"
      buttonData={{ "data-module": grade.moduleId, "data-action": "connect" }}
      popClassName="nt-kind-pop nt-connect-pop"
    >
      {(close) => (
        <>
          <div className="nt-kind-top">
            <span className="nt-course-num" aria-hidden="true">
              {grade.grade}
            </span>
            <div>
              <h2 className="nt-kind-name">
                {words.text("subjects.grade", { grade: grade.grade })}
              </h2>
              <p className="nt-kind-sub">
                {words.text("subjects.connect-sub", { course: course.title })}
              </p>
            </div>
          </div>
          <ul className="nt-kind-lines">
            <li>
              <span className="nt-kind-sign" aria-hidden="true">
                <Icon value="grade-teaches" />
              </span>
              {list === undefined || list.count === 0
                ? words.text("subjects.connect-lessons", { grade: grade.grade })
                : words.text("subjects.connect-teaches", { count: list.count, grade: grade.grade })}
            </li>
            {course.evolving ? (
              <li>
                <span className="nt-kind-sign" data-kind="evolving" aria-hidden="true">
                  <Sparkle />
                </span>
                {words.text("subjects.connect-ai")}
              </li>
            ) : null}
            {about === undefined ? null : (
              <li>
                <span className="nt-kind-sign" aria-hidden="true">
                  <Icon value="about-course" />
                </span>
                {words.text("subjects.connect-made", {
                  version: about.version,
                  authors: listFormat(language, { type: "conjunction" }).format(about.authors),
                  license: about.license,
                })}
              </li>
            )}
          </ul>
          <div className="nt-connect-acts">
            {/* Not disabled while a press is under way: a disabled button would drop the focus. */}
            <button
              type="button"
              className="nt-icon-text"
              aria-disabled={pending}
              onClick={() => {
                if (pending) return;
                close();
                onConnect(grade.moduleId);
              }}
            >
              <Icon value="add" />
              {words.text("subjects.connect")}
            </button>
            <button type="button" className="nt-link" onClick={close}>
              {words.text("subjects.not-now")}
            </button>
          </div>
        </>
      )}
    </PopOver>
  );
}

/** A grade's row of a course's card: its number, version and skills, and what it takes. */
function GradeRow({
  course,
  grade,
  pending,
  onConnect,
}: {
  readonly course: CourseCard["course"];
  readonly grade: CourseCard["grades"][number];
  readonly pending: boolean;
  readonly onConnect: (moduleId: string) => void;
}) {
  const { words } = useLanguage();
  const id = useId();
  const card = grade.card;
  const about = card?.about;
  const list = card?.skillList;
  const sub =
    about === undefined
      ? card !== undefined && card.digest === undefined
        ? words.text("subjects.unavailable")
        : ""
      : list === undefined
        ? words.text("subjects.grade-version", { version: about.version })
        : words.text("subjects.grade-row", {
            version: about.version,
            skills: words.text("subjects.skill-total", { count: list.count }),
          });
  return (
    <li className="nt-course-row">
      <span className="nt-course-num" data-off={String(!grade.connected)} aria-hidden="true">
        {grade.grade}
      </span>
      <span className="nt-course-row-words">
        <span id={id} className="nt-course-row-name">
          {words.text("subjects.grade", { grade: grade.grade })}
        </span>
        {sub === "" ? null : <span className="nt-course-row-sub">{sub}</span>}
      </span>
      {grade.connected ? (
        <p className="nt-connected-mark nt-course-on">
          <span className="nt-course-on-sign">
            <Icon value="state-mastered" />
          </span>
          {words.text("catalog.is-connected")}
        </p>
      ) : (
        <ConnectGrade
          course={course}
          grade={grade}
          pending={pending}
          describedBy={id}
          onConnect={onConnect}
        />
      )}
      {card === undefined ? null : (
        // The row's focus comes back here: from its grade's page, and once it is connected.
        <IconButton
          value="about-module"
          className="nt-course-about"
          aria-describedby={id}
          data-module={grade.moduleId}
          data-about=""
          {...(grade.connected ? { "data-action": "disconnect" } : {})}
          onClick={() => openModulePage(grade.moduleId)}
        />
      )}
    </li>
  );
}

/** A course's card of Subjects, across the width. */
function CourseItem({
  card,
  pending,
  onConnect,
}: {
  readonly card: CourseCard;
  readonly pending: boolean;
  readonly onConnect: (moduleId: string) => void;
}) {
  const { words } = useLanguage();
  const id = useId();
  const { course, grades } = card;
  const kind = courseKind(card);
  const line = words.text("subjects.course-line", {
    subject: subjectOf(course.subject, words),
    grades: gradesOf(card, words),
    connected: grades.filter((grade) => grade.connected).length,
    count: grades.length,
  });
  return (
    <li className="nt-card nt-course">
      <article aria-labelledby={id}>
        <div className="nt-course-head">
          <ModuleTile moduleId={course.courseId} title={course.title} />
          <div className="nt-course-words">
            <div className="nt-course-name">
              <h3 id={id} lang={course.language}>
                {course.title}
              </h3>
              {kind === undefined ? null : (
                <span className="nt-subject-kind" data-kind={kind}>
                  {kind === "adaptive" ? <Icon value="engine" /> : null}
                  {kind === "sheet" ? <Icon value="sheet" /> : null}
                  {kind === "sequential" ? <Icon value="chain" /> : null}
                  {words.text(
                    kind === "rubric" ? "skill-state.feedback-by-criteria" : `home.${kind}`,
                  )}
                </span>
              )}
              {course.evolving ? <KindMark kind="evolving" icon="evolving" /> : null}
            </div>
            <p className="nt-course-line">{line}</p>
          </div>
          <CourseAbout card={card} describedBy={id} />
        </div>
        <p className="nt-course-desc" lang={course.language}>
          {course.description}
        </p>
        <ul className="nt-course-rows">
          {grades.map((grade) => (
            <GradeRow
              key={grade.grade}
              course={course}
              grade={grade}
              pending={pending}
              onConnect={onConnect}
            />
          ))}
        </ul>
      </article>
    </li>
  );
}

/** Two cards of the catalog while its lists are read, in the cards' own frame. */
function CardsLoading() {
  return (
    <Loading>
      <ul className="nt-cards nt-catalog" aria-hidden="true">
        {[0, 1].map((n) => (
          <li key={n} className="nt-card nt-module nt-catalog-card">
            <div className="nt-module-head">
              <Sk width="3.25rem" height="3.25rem" radius="0.9375rem" />
              <div className="nt-loading nt-catalog-loading">
                <Sk width="11rem" height="1.125rem" radius="0.3125rem" />
                <Sk width="7rem" height="0.75rem" radius="0.25rem" />
              </div>
            </div>
            <div className="nt-catalog-foot">
              <Sk width="7rem" height="0.875rem" radius="0.3125rem" />
              <Sk width="8rem" height="var(--nt-target)" radius="999px" />
            </div>
          </li>
        ))}
      </ul>
    </Loading>
  );
}

export interface CatalogScreenProps {
  /** The modules connected, as cards; none while they come. */
  readonly connected: readonly ModuleCard[] | undefined;
  /** The catalog's modules, connected ones too; none while they come. */
  readonly catalog: readonly ModuleCard[] | undefined;
  /** The courses of the catalog: each one card, its grades its rows. */
  readonly courses?: readonly CourseInfo[] | undefined;
  /** What the last connection or disconnection came to, when it did not answer. */
  readonly failure?: Failure | undefined;
  /** A connection or disconnection under way. */
  readonly pending?: boolean;
  readonly onConnect: (moduleId: string) => void;
  /** Asks for the lists again: offered when the names of some modules did not come. */
  readonly onRetry?: () => void;
  /** A module page stands over the screen: it is inert under it. */
  readonly inert?: boolean;
}

/** The screen itself, from what its container has read. */
export function CatalogScreen({
  connected,
  catalog,
  courses,
  failure,
  pending = false,
  onConnect,
  onRetry,
  inert = false,
}: CatalogScreenProps) {
  const { language, words } = useLanguage();
  const connectedId = useId();
  const moreId = useId();
  const compare = useMemo(() => collator(language).compare, [language]);
  const groups =
    connected === undefined || catalog === undefined
      ? undefined
      : grouped(courses ?? [], connected, catalog);
  const own = new Set(connected?.map((card) => card.moduleId));
  const mine =
    connected === undefined ? undefined : byTitle(groups?.connected ?? connected, compare);
  const more =
    catalog === undefined
      ? undefined
      : byTitle(
          (groups?.catalog ?? catalog).filter((card) => !own.has(card.moduleId)),
          compare,
        );
  // A course with a grade connected is first among the connected, another first among the rest.
  const byCourse = [...(groups?.courses ?? [])].sort((a, b) =>
    compare(a.course.title, b.course.title),
  );
  const ownCourses = byCourse.filter((card) => card.grades.some((grade) => grade.connected));
  const moreCourses = byCourse.filter((card) => !card.grades.some((grade) => grade.connected));
  const courseItems = (cards: readonly CourseCard[]) =>
    cards.map((card) => (
      <CourseItem key={card.course.courseId} card={card} pending={pending} onConnect={onConnect} />
    ));
  // The modules of a course's grades too, which are rows and not cards.
  const unnamed = [...(connected ?? []), ...(catalog ?? [])].some((card) => card.unnamed === true);
  return (
    <Screen title={words.text("catalog.title")} layout="reference" inert={inert}>
      {failure === undefined ? null : (
        <p role="alert" className="nt-error">
          {failureText(failure, words)}
        </p>
      )}
      {unnamed && onRetry !== undefined ? (
        <div role="status">
          <p>{words.text("subjects.unnamed")}</p>
          <button type="button" onClick={onRetry}>
            {words.text("boot.retry")}
          </button>
        </div>
      ) : null}
      <section aria-labelledby={connectedId}>
        <h2 id={connectedId} className="nt-caps">
          {mine === undefined ? (
            // The count comes with the list: its place a shape till then.
            <>
              {words.pattern("catalog.connected").split("{count}")[0]}
              <Sk width="1.25rem" height="0.75rem" radius="0.25rem" className="nt-sk-inline" />
            </>
          ) : (
            words.text("catalog.connected", { count: mine.length + ownCourses.length })
          )}
        </h2>
        {mine === undefined ? (
          <CardsLoading />
        ) : mine.length === 0 && ownCourses.length === 0 ? (
          <p>{words.text("subjects.none")}</p>
        ) : (
          <ul className="nt-cards nt-catalog">
            {courseItems(ownCourses)}
            {mine.map((card) => (
              <Card key={card.moduleId} card={card} action="disconnect" pending={pending} />
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby={moreId}>
        <h2 id={moreId} className="nt-caps">
          {words.text("catalog.more")}
        </h2>
        {more === undefined ? (
          <CardsLoading />
        ) : more.length === 0 && moreCourses.length === 0 ? (
          <p>{words.text("subjects.catalog-empty")}</p>
        ) : (
          <ul className="nt-cards nt-catalog">
            {courseItems(moreCourses)}
            {more.map((card) => (
              <Card
                key={card.moduleId}
                card={card}
                action="connect"
                pending={pending}
                onConnect={onConnect}
              />
            ))}
          </ul>
        )}
      </section>
    </Screen>
  );
}

/**
 * The module page of a module of the lists, over Subjects: its card, connected or in the catalog, a
 * grade of a course its course's too; shapes while the lists come, and Subjects in its place for a
 * module neither lists.
 */
function PageOver({
  profileId,
  moduleId,
  device,
  modules,
}: {
  readonly profileId: string;
  readonly moduleId: string;
  readonly device: Device | undefined;
  readonly modules: ReturnType<typeof useModules>;
}) {
  const { files } = usePackages();
  const { connected, catalog, courses } = modules;
  const mine = connected?.find((card) => card.moduleId === moduleId);
  const card = mine ?? catalog?.find((each) => each.moduleId === moduleId);
  const own = mine !== undefined;
  const known = connected !== undefined && catalog !== undefined;
  const { page, retry } = useModulePage(
    profileId,
    moduleId,
    card?.digest,
    own && card?.sheet !== true,
  );
  const solve = useSolve(profileId, device);
  const media = useMemo(
    () => (card?.digest === undefined ? undefined : files.media(card.digest)),
    [files, card?.digest],
  );
  useEffect(() => {
    if (known && card === undefined) redirect(SUBJECTS);
  }, [known, card]);
  // Its opener takes the focus back as the page goes, now that Subjects is no longer inert; after
  // Disconnect, the module's Connect once the change has moved its card — until then its link,
  // from which the change moves the focus to Connect when it comes.
  const disconnecting = useRef(false);
  // A failure of a press on this page, not another's.
  const [pressed, setPressed] = useState(false);
  useEffect(
    () => () => {
      forgetOpener();
      const module = `[data-module="${CSS.escape(moduleId)}"]`;
      const at = disconnecting.current
        ? document.querySelector<HTMLElement>(`${module}[data-action="connect"]`)
        : null;
      (
        (at instanceof HTMLButtonElement ? at : at?.querySelector("button")) ??
        document.querySelector<HTMLElement>(`${module}[data-about]`)
      )?.focus();
    },
    [moduleId],
  );
  const course = courses?.find((each) => each.grades.some((grade) => grade.moduleId === moduleId));
  const grade = course?.grades.find((each) => each.moduleId === moduleId);
  return (
    <ModulePage
      card={card ?? { moduleId, title: "" }}
      own={own}
      page={page}
      reading={card === undefined}
      {...(course === undefined || grade === undefined
        ? {}
        : { grade: { courseId: course.courseId, grade: grade.grade } })}
      {...(media === undefined ? {} : { media })}
      pending={modules.pending}
      failure={pressed ? modules.failure : undefined}
      note={card === undefined ? null : solve.noteOf(card)}
      onBack={closeModulePage}
      onMap={() => navigate(moduleMapRoute(moduleId))}
      onContinue={() => {
        if (card !== undefined) solve.onSolve(card);
      }}
      onConnect={() => {
        setPressed(true);
        modules.connect(moduleId);
      }}
      onDisconnect={() => {
        disconnecting.current = true;
        modules.disconnect(moduleId);
        closeModulePage();
      }}
      onRetry={retry}
    />
  );
}

/**
 * Subjects of the learner chosen: what api says is connected and in the catalog, and over it the
 * page of the module the route names.
 */
export function SubjectsPage({
  profileId,
  moduleId,
  device,
}: {
  readonly profileId: string;
  /** The module whose page stands over Subjects. */
  readonly moduleId?: string;
  /** The device, whose database the attempt closed goes from; none in a screen's own test. */
  readonly device?: Device;
}) {
  const modules = useModules(profileId, true, true);
  if (modules.failed !== undefined) {
    return <ReadFailed failure={modules.failed} onRetry={modules.retry} />;
  }
  return (
    <>
      <CatalogScreen
        connected={modules.connected}
        catalog={modules.catalog}
        courses={modules.courses}
        failure={moduleId === undefined ? modules.failure : undefined}
        pending={modules.pending}
        onRetry={modules.retry}
        onConnect={modules.connect}
        inert={moduleId !== undefined}
      />
      {moduleId === undefined ? null : (
        <PageOver
          key={moduleId}
          profileId={profileId}
          moduleId={moduleId}
          device={device}
          modules={modules}
        />
      )}
    </>
  );
}
