// The module page, as the mockup's `module-page`: from "About the module" of a module's card in
// Subjects, or ⓘ of a course's grade, it comes in from the right over Subjects and the row of
// places, which it makes inert, at `#/subjects/<module ID>`. Its top row holds "‹ Subjects" and, on
// a connected module with a map of its own, the skill map; a swipe from the left edge goes back
// too. Under it the module's header — its tile, title, tagline and line, Continue and "Connected" or
// Connect, and the profile's progress —, the facts, About the module with its techniques, the
// example tasks on their squared sheets with no answer, the skills by tier, Information, and on a
// connected module "Disconnect the module", the one place a module is disconnected. A block the
// module has no data for is not drawn; while the module is read, the shapes of the page stand. The
// module's own texts are in its explanation language, the rest in the screen's. The focus comes to
// the page's heading as it opens, and goes back to the link that opened it as it closes.
import type { Media } from "@altnovatrail/spec/canvas";
import { type PointerEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import type { Failure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { Icon } from "../app/Icon.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { collator } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { Picture } from "../packages/Picture.tsx";
import { ModuleTile } from "./ModuleTile.tsx";
import { type ModulePageView, pageOf, TECHNIQUES_SHOWN } from "./modulePage.ts";
import type { ModuleCard } from "./modules.ts";
import type { PageRead } from "./useModulePage.ts";

/** How near the left edge a swipe back starts, and how far right it goes, CSS px. */
const EDGE = 24;
const SWIPE = 72;

export interface ModulePageProps {
  /** The module's card, of Subjects. */
  readonly card: ModuleCard;
  /** The module is connected to the profile. */
  readonly own: boolean;
  /** What the page has read of the module. */
  readonly page: PageRead;
  /** A grade of a course: its tile is its number on the course's. */
  readonly grade?: { readonly courseId: string; readonly grade: number };
  /** The pictures of the module's package, for its examples; none draws their `alt` alone. */
  readonly media?: Media;
  /** A connection or disconnection under way. */
  readonly pending?: boolean;
  /** What the last connection came to, when it did not answer. */
  readonly failure?: Failure | undefined;
  /** What Continue came to: the question before another task closes, nothing, a failure. */
  readonly note?: ReactNode;
  readonly onBack: () => void;
  readonly onMap?: () => void;
  readonly onContinue: () => void;
  readonly onConnect: () => void;
  readonly onDisconnect: () => void;
  readonly onRetry: () => void;
  /** The module's card has not come yet, as after a reload on the page: its shapes stand. */
  readonly reading?: boolean;
}

/** The shapes of the page while the module is read: its header, facts and blocks. */
function PageShapes({ title }: { readonly title: string }) {
  return (
    <Loading className="nt-mp-col nt-mp-wait">
      <h1 tabIndex={-1} className="nt-hidden-label">
        {title}
      </h1>
      <div className="nt-mp-head" aria-hidden="true">
        {/* Its size is the tile's, by the width of the window. */}
        <Sk className="nt-mp-tile" height="var(--nt-mp-tile)" />
        <div className="nt-mp-words">
          <Sk width="60%" height="1.875rem" />
          <Sk width="75%" height="1rem" />
          <Sk width="45%" height="0.8125rem" />
          <Sk
            width="11.25rem"
            height="2.75rem"
            radius="1.375rem"
            style={{ marginBlockStart: 10 }}
          />
        </div>
      </div>
      <Sk width="100%" height="4.75rem" radius="0.875rem" />
      <div className="nt-mp-words" aria-hidden="true">
        <Sk width="12.5rem" height="1.375rem" />
        <Sk width="100%" height="0.875rem" />
        <Sk width="92%" height="0.875rem" />
        <Sk width="70%" height="0.875rem" />
      </div>
      <Sk width="100%" height="13.75rem" radius="1.25rem" />
    </Loading>
  );
}

/** About the module: its description and the techniques of its catalog, the rest behind a chip. */
function About({ view }: { readonly view: ModulePageView }) {
  const { words } = useLanguage();
  const id = useId();
  const [all, setAll] = useState(false);
  const { techniques } = view;
  if (view.description.length === 0 && techniques.length === 0) return null;
  const shown = all ? techniques : techniques.slice(0, TECHNIQUES_SHOWN);
  const rest = techniques.length - shown.length;
  return (
    <section className="nt-mp-sec" aria-labelledby={id}>
      <h2 id={id} className="nt-mp-h">
        {words.text("subjects.about")}
      </h2>
      {view.description.map((paragraph, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the paragraphs never change their order.
        <p key={n} className="nt-mp-desc" lang={view.language}>
          {paragraph}
        </p>
      ))}
      {techniques.length === 0 ? null : (
        <div className="nt-mp-chips">
          <span className="nt-mp-chips-k">{words.text("module.techniques")}</span>
          <ul className="nt-mp-chip-list" lang={view.language}>
            {shown.map((technique) => (
              <li key={technique} className="nt-mp-chip">
                {technique}
              </li>
            ))}
          </ul>
          {rest > 0 ? (
            <button type="button" className="nt-mp-more" onClick={() => setAll(true)}>
              <span className="nt-mp-chip">
                {words.text("subjects.skills-more", { count: rest })}
              </span>
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}

/** The example tasks, each on a squared sheet: its statement and pictures, skill, band and difficulty. */
function Examples({ view, media }: { readonly view: ModulePageView; readonly media?: Media }) {
  const { words } = useLanguage();
  const id = useId();
  if (view.examples.length === 0) return null;
  return (
    <section className="nt-mp-sec" aria-labelledby={id}>
      <div className="nt-mp-h2">
        <h2 id={id} className="nt-mp-h">
          {words.text("module.examples")}
        </h2>
        {view.banded ? <span>{words.text("module.examples-sub")}</span> : null}
      </div>
      <ul className="nt-mp-grid nt-mp-examples" data-count={Math.min(view.examples.length, 3)}>
        {view.examples.map((example) => (
          <li key={example.task.id} className="nt-mp-card nt-mp-ex">
            <div className="nt-mp-paper" lang={view.language}>
              {example.task.statement.map((part, n) => {
                const said = part.text ?? (media === undefined ? part.alt : undefined);
                return part.picture !== undefined && media !== undefined ? (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a statement's parts keep their order.
                  <Picture key={n} part={part} media={media} />
                ) : said === undefined ? null : (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a statement's parts keep their order.
                  <p key={n} className="nt-mp-text">
                    {said}
                  </p>
                );
              })}
            </div>
            <div className="nt-mp-ex-foot">
              <span className="nt-mp-ex-words">
                {example.skill === undefined ? null : <b lang={view.language}>{example.skill}</b>}
                {example.band === undefined ? null : (
                  <span lang={view.language}>{example.band}</span>
                )}
              </span>
              <span className="nt-mp-diff-at">
                <span className="nt-mp-diff-k" aria-hidden="true">
                  {words.text("module.difficulty-word")}
                </span>
                <span
                  className="nt-mp-diff"
                  role="img"
                  aria-label={words.text("module.difficulty", { difficulty: example.difficulty })}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <i key={n} className="nt-mp-dot" data-on={String(n <= example.difficulty)} />
                  ))}
                </span>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What it teaches: the skills by tier, each its state and count of tasks, and the skill map. */
function Skills({ view, onMap }: { readonly view: ModulePageView; readonly onMap?: () => void }) {
  const { words } = useLanguage();
  const id = useId();
  if (view.skillCount === 0) return null;
  return (
    <section className="nt-mp-sec" aria-labelledby={id}>
      <div className="nt-mp-h2">
        <h2 id={id} className="nt-mp-h">
          {words.text("module.skills-head", { count: view.skillCount })}
        </h2>
        {view.hasMap && onMap !== undefined ? (
          <button type="button" className="nt-mp-link nt-icon-text" onClick={onMap}>
            {words.text("subjects.open-map")}
            <Icon value="more" />
          </button>
        ) : null}
      </div>
      <div className="nt-mp-grid nt-mp-tiers" data-count={Math.min(view.tiers.length, 4)}>
        {view.tiers.map((tier) => (
          <section key={tier.key} className="nt-mp-card nt-mp-tier" aria-label={tier.name}>
            <div className="nt-mp-tier-head">
              <b {...(tier.named ? { lang: view.language } : {})}>{tier.name}</b>
              {tier.sub === undefined ? null : <span>{tier.sub}</span>}
            </div>
            <ul>
              {tier.skills.map((skill) => (
                <li key={skill.id} className="nt-mp-row">
                  <span className="nt-mp-skill">
                    {skill.status === undefined ? null : (
                      <span className="nt-dots" aria-hidden="true">
                        <i className="nt-mp-sq" data-state={skill.status} />
                      </span>
                    )}
                    <span lang={view.language}>{skill.title}</span>
                    {skill.status === undefined ? null : (
                      <span className="nt-hidden-label">
                        , {words.text(`skill-state.${skill.status}`)}
                      </span>
                    )}
                  </span>
                  {skill.tasks === undefined ? null : (
                    <span className="nt-mp-n">
                      <span aria-hidden="true">{skill.tasks}</span>
                      <span className="nt-hidden-label">
                        {words.text("module.skill-tasks", { count: skill.tasks })}
                      </span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {view.legend.length === 0 && !view.counted ? null : (
        <ul className="nt-mp-legend">
          {view.legend.map((status) => (
            <li key={status} className="nt-mp-key">
              <span className="nt-dots" aria-hidden="true">
                <i className="nt-mp-sq" data-state={status} />
              </span>
              {words.text(`skill-state.${status}`)}
            </li>
          ))}
          {view.counted ? <li className="nt-mp-key">{words.text("module.tasks-number")}</li> : null}
        </ul>
      )}
    </section>
  );
}

/** The page's own column, once the module is read. */
function PageBody({
  view,
  props,
}: {
  readonly view: ModulePageView;
  readonly props: ModulePageProps;
}) {
  const { words } = useLanguage();
  const infoId = useId();
  const { card, own, grade, pending = false } = props;
  // Connect on the page gives way to Continue, which takes the focus Connect had.
  const go = useRef<HTMLButtonElement>(null);
  const was = useRef(own);
  useEffect(() => {
    if (own && !was.current) go.current?.focus();
    was.current = own;
  }, [own]);
  return (
    <div className="nt-mp-col">
      <header className="nt-mp-head">
        {grade === undefined ? (
          <ModuleTile moduleId={card.moduleId} title={view.title} className="nt-mp-tile" />
        ) : (
          <ModuleTile
            moduleId={grade.courseId}
            title={view.title}
            glyph={String(grade.grade)}
            className="nt-mp-tile"
          />
        )}
        <div className="nt-mp-words">
          <h1 tabIndex={-1} className="nt-mp-title" lang={view.language}>
            {view.title}
          </h1>
          {view.tagline === undefined ? null : (
            <p className="nt-mp-tagline" lang={view.language}>
              {view.tagline}
            </p>
          )}
          <p className="nt-mp-line">{view.line}</p>
          <div className="nt-mp-acts">
            {own ? (
              <>
                <button ref={go} type="button" className="nt-mp-go" onClick={props.onContinue}>
                  {words.text("module.continue")}
                </button>
                <p className="nt-mp-on nt-icon-text">
                  <Icon value="state-mastered" />
                  {words.text("catalog.is-connected")}
                </p>
              </>
            ) : (
              // Not disabled while a press is under way: a disabled button would drop the focus.
              <button
                type="button"
                className="nt-mp-go nt-icon-text"
                aria-disabled={pending}
                onClick={() => {
                  if (!pending) props.onConnect();
                }}
              >
                <Icon value="add" />
                {words.text("subjects.connect")}
              </button>
            )}
            {view.progress === undefined ? null : <p className="nt-mp-progress">{view.progress}</p>}
          </div>
          {props.failure === undefined ? null : (
            <p role="alert" className="nt-error">
              {failureText(props.failure, words)}
            </p>
          )}
          {props.note}
        </div>
      </header>
      <ul
        className="nt-mp-facts"
        aria-label={words.text("module.facts")}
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
      <About view={view} />
      <Examples view={view} {...(props.media === undefined ? {} : { media: props.media })} />
      <Skills view={view} {...(props.onMap === undefined ? {} : { onMap: props.onMap })} />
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
        {own ? (
          // Not disabled while a press is under way: a disabled button would drop the focus.
          <button
            type="button"
            className="nt-mp-off nt-icon-text"
            aria-disabled={pending}
            onClick={() => {
              if (!pending) props.onDisconnect();
            }}
          >
            <Icon value="disconnect" />
            {words.text("module.disconnect")}
          </button>
        ) : null}
      </section>
    </div>
  );
}

/** The module page itself, from what its container has read. */
export function ModulePage(props: ModulePageProps) {
  const { language, words } = useLanguage();
  const { card, own, page, onBack } = props;
  const root = useRef<HTMLElement>(null);
  const edge = useRef<number | undefined>(undefined);
  const view =
    page.status === "done"
      ? pageOf({ ...page.read, card, own }, words, language, collator(language).compare)
      : undefined;
  const title = view?.title ?? (card.title === "" ? card.moduleId : card.title);
  // The way to the skill map stands while the module is read, as it does once it is.
  const hasMap = own && card.digest !== undefined && card.sheet !== true;

  useEffect(() => {
    const before = document.title;
    document.title = words.text("app.document-title", { screen: title });
    return () => {
      document.title = before;
    };
  }, [title, words]);

  // The heading takes the focus as the page opens — from its opener, inert beneath it —, and again
  // as the page's content takes the place of its shapes, while the focus is not on the page's own
  // controls.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the focus moves as the read ends.
  useEffect(() => {
    const at = document.activeElement;
    const page = root.current;
    if (page === null) return;
    if (at === null || !page.contains(at) || at === page || at.tagName === "H1") {
      page.querySelector<HTMLHeadingElement>("h1")?.focus();
    }
  }, [page.status]);

  return (
    <section
      ref={root}
      className="nt-mp"
      aria-label={title}
      lang={language}
      onPointerDown={(event: PointerEvent<HTMLElement>) => {
        const left = event.currentTarget.getBoundingClientRect().left;
        edge.current = event.clientX - left < EDGE ? event.clientX : undefined;
      }}
      onPointerUp={(event: PointerEvent<HTMLElement>) => {
        const from = edge.current;
        edge.current = undefined;
        if (from !== undefined && event.clientX - from > SWIPE) onBack();
      }}
      onPointerCancel={() => {
        edge.current = undefined;
      }}
    >
      <div className="nt-mp-bar">
        <button type="button" className="nt-mp-pill nt-icon-text" onClick={onBack}>
          <Icon value="back" />
          {words.text("nav.subjects")}
        </button>
        {hasMap && page.status !== "failed" && props.onMap !== undefined ? (
          <button type="button" className="nt-mp-pill nt-icon-text" onClick={props.onMap}>
            <Icon value="skill-map" />
            {words.text("skillmap.title")}
          </button>
        ) : null}
      </div>
      {props.reading === true ? (
        <PageShapes title={title} />
      ) : card.digest === undefined ? (
        // No current version for the learner: nothing to read but its name, and on a connected
        // module the one way to disconnect it.
        <div className="nt-mp-col">
          <h1
            tabIndex={-1}
            className="nt-mp-title"
            {...(card.language === undefined ? {} : { lang: card.language })}
          >
            {title}
          </h1>
          <p>{words.text("subjects.unavailable")}</p>
          {own ? (
            <button
              type="button"
              className="nt-mp-off nt-icon-text"
              aria-disabled={props.pending === true}
              onClick={() => {
                if (props.pending !== true) props.onDisconnect();
              }}
            >
              <Icon value="disconnect" />
              {words.text("module.disconnect")}
            </button>
          ) : null}
        </div>
      ) : page.status === "loading" ? (
        <PageShapes title={title} />
      ) : page.status === "failed" ? (
        <div className="nt-mp-col">
          <h1
            tabIndex={-1}
            className="nt-mp-title"
            {...(card.language === undefined ? {} : { lang: card.language })}
          >
            {title}
          </h1>
          <p role="alert" className="nt-error">
            {failureText(page.failure, words)}
          </p>
          <button type="button" onClick={props.onRetry}>
            {words.text("boot.retry")}
          </button>
        </div>
      ) : view === undefined ? null : (
        <PageBody view={view} props={props} />
      )}
    </section>
  );
}
