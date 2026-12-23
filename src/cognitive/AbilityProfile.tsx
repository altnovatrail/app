// The tab Skills of the cognitive map: the profile of abilities, one card with a row per area with
// tasks — its name and tag, its level's step with the chip of the month over the bar of four steps,
// the month's change its end in green or red, and the tasks from its modules, each module a part in
// its colour, pale below 15 tasks; with one module the skills mastered in its place, and no filter.
// Where the level and the tasks do not fit side by side, and on the phone, the row has no tasks: the
// window has them. An area with no task is not shown. The level's tooltip — its step, the points to
// the next and the month's change — stands under the pointer on the level and with the row's
// keyboard focus; a tap opens the row's window, as on touch: at the card's top right, its line,
// its level by module, the shares right at the first try and with a hint, its strongest and hardest
// skill, the goal's button the screen gives, and "Skills: N of M", which opens the sheet of its
// skills by module, each a way to its module's skill map. With two modules or more, the filter's
// button at the card's top right opens the list of the modules: what it chooses asks api for
// nothing, and is kept on the device for the profile by the screen. While the map is read, the
// shapes of four rows.
import { type ReactNode, type RefObject, useId } from "react";
import { IconButton } from "../app/IconButton.tsx";
import { navigate } from "../app/router.ts";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Words } from "../i18n/words.ts";
import { moduleMapRoute } from "../skills/SkillMapScreen.tsx";
import { Cell } from "../subjects/SkillCells.tsx";
import { isNoTasks } from "../subjects/states.ts";
import {
  type Ability,
  barOf,
  type ModuleSkills,
  type Profile,
  STEPS,
  stepAt,
  stepOf,
  type Tag,
} from "./abilities.ts";
import { areaTitle } from "./goal.ts";

/** The colours of the modules, by their place in the profile's list, as many as `--nt-mod-*`. */
export const MODULE_COLOURS = 5;

/** What the profile shows of the modules: their titles, and the place of each, its colour. */
export interface ModulesShown {
  readonly title: (moduleId: string) => string;
  readonly profile: Profile;
}

/** A module's colour, by its place in the list: the `data-mod` its dot and part take. */
function colour(profile: Profile, moduleId: string): number {
  return Math.max(0, profile.modules.indexOf(moduleId)) % MODULE_COLOURS;
}

/** A module's dot, in its colour. */
function Dot({ at, pale = false }: { readonly at: number; readonly pale?: boolean }) {
  return (
    <i className="nt-cog-mdot" data-mod={at} data-pale={pale ? "" : undefined} aria-hidden="true" />
  );
}

/** A level's step by name. */
function stepName(level: number, words: Words): string {
  return words.text(`cognitive.step-${stepOf(level)}`);
}

/** The chip of the month: higher, a new step, lower, no change, the first month; and its tone. */
function trendOf(row: Ability, words: Words): { text: string; tone: "up" | "down" | "flat" } {
  const { change } = row;
  if (change.kind === "up") {
    return {
      text: words.text(change.newStep ? "cognitive.trend-new-step" : "cognitive.trend-up"),
      tone: "up",
    };
  }
  if (change.kind === "down") return { text: words.text("cognitive.trend-down"), tone: "down" };
  return { text: words.text(`cognitive.trend-${change.kind}`), tone: "flat" };
}

/** The tooltip's line of the month, beside the swatch of its end where there is one. */
function monthLine(row: Ability, words: Words): string {
  const { change } = row;
  if (change.kind === "up") return words.text("cognitive.tip-rose", { count: change.by });
  if (change.kind === "down") return words.text("cognitive.tip-fell", { count: change.by });
  return words.text(`cognitive.tip-${change.kind}`);
}

/** A row's tag in words; none for none. */
function tagText(tag: Tag | null, tasks: number, words: Words): string {
  if (tag === null) return "";
  if (tag === "few") return words.text("cognitive.tag-few", { count: tasks });
  return words.text(`cognitive.tag-${tag}`);
}

/** The heads of the rows' columns: drawn, not read, as the mockup's. */
function Heads({ many }: { readonly many: boolean }) {
  const { words } = useLanguage();
  return (
    <div className="nt-cog-ab nt-cog-ab-head" aria-hidden="true">
      <span className="nt-cog-ab-name nt-cog-h">{words.text("cognitive.ab-head")}</span>
      <span className="nt-cog-ab-rest">
        <span className="nt-cog-ab-lvl nt-cog-h nt-cog-h-steps">
          {STEPS.map(({ step }) => (
            <span key={step}>{words.text(`cognitive.step-${step}`)}</span>
          ))}
        </span>
        <span className="nt-cog-ab-src nt-cog-h">
          {words.text(many ? "cognitive.from-head" : "cognitive.skills-head")}
        </span>
      </span>
    </div>
  );
}

/** The bar of the four steps: each segment its share in blue, then the month's end in its colour. */
function Steps({ row }: { readonly row: Ability }) {
  const bar = barOf(row);
  return (
    <span className="nt-cog-steps" aria-hidden="true">
      {bar.segments.map((segment, at) => (
        <span key={STEPS[at]?.step} className="nt-cog-seg">
          <span className="nt-cog-seg-b" style={{ inlineSize: `${segment.fill}%` }} />
          {bar.end === null || segment.end === 0 ? null : (
            <span
              className="nt-cog-seg-e"
              data-end={bar.end}
              style={{ insetInlineStart: `${segment.fill}%`, inlineSize: `${segment.end}%` }}
            />
          )}
        </span>
      ))}
    </span>
  );
}

/**
 * The level's tooltip: its step and level, the points to the next step and how the level grows —
 * at Mastery that alone —, and the month's change, the swatch of its end where there is one.
 */
function LevelTip({ row, id }: { readonly row: Ability; readonly id: string }) {
  const { words } = useLanguage();
  const next = STEPS[stepAt(row.level) + 1];
  const grows = words.text("cognitive.tip-grows");
  const end = barOf(row).end;
  return (
    <span className="nt-cog-lt" role="tooltip" id={id} aria-hidden="true">
      <span className="nt-cog-lt-t">
        {words.text("cognitive.tip-step", { step: stepName(row.level, words), level: row.level })}
      </span>{" "}
      <span>
        {next === undefined
          ? grows
          : `${words.text("cognitive.tip-next", {
              step: words.text(`cognitive.step-${next.step}`),
              count: next.from - row.level,
            })} ${grows}`}
      </span>{" "}
      <span className="nt-cog-lt-c">
        {end === null ? null : <i data-end={end} />}
        {monthLine(row, words)}
      </span>
    </span>
  );
}

/** "a of b skills mastered". */
function masteredText(mastered: number, skills: number, words: Words): string {
  return words.text("cognitive.profile-mastered", { mastered, count: skills });
}

/** An ability's row, a button that opens its window. */
function Row({
  row,
  shown,
  open,
  onOpen,
}: {
  readonly row: Ability;
  readonly shown: ModulesShown;
  readonly open: boolean;
  readonly onOpen: () => void;
}) {
  const { language, words } = useLanguage();
  const many = shown.profile.modules.length > 1;
  const tip = useId();
  const trend = trendOf(row, words);
  return (
    <button
      type="button"
      className="nt-cog-ab"
      data-area={row.area}
      data-goal={row.tag === "goal" ? "" : undefined}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-describedby={tip}
      onClick={onOpen}
    >
      <span className="nt-cog-ab-name">
        <span className="nt-cog-ab-n">{areaTitle(row.area, language)}</span>
        <span className="nt-cog-ab-tag" data-tag={row.tag ?? undefined}>
          {tagText(row.tag, row.tasks, words)}
        </span>
      </span>
      <span className="nt-cog-ab-rest">
        <span className="nt-cog-ab-lvl">
          <span className="nt-cog-ab-lw">
            <span className="nt-cog-step">{stepName(row.level, words)}</span>
            <span className="nt-cog-trend" data-tone={trend.tone}>
              {trend.text}
            </span>
          </span>
          <Steps row={row} />
          <LevelTip row={row} id={tip} />
        </span>
        {many ? (
          <span className="nt-cog-ab-src">
            <span className="nt-cog-stack" aria-hidden="true">
              {row.parts.map((part) => (
                <span
                  key={part.moduleId}
                  data-mod={colour(shown.profile, part.moduleId)}
                  data-pale={part.pale ? "" : undefined}
                  style={{ flexGrow: part.tasks }}
                />
              ))}
            </span>
            <span className="nt-cog-src-l">
              {row.parts.map((part) => (
                <span key={part.moduleId}>
                  <Dot at={colour(shown.profile, part.moduleId)} pale={part.pale} />
                  {`${shown.title(part.moduleId)} ${part.tasks}`}
                </span>
              ))}
            </span>
          </span>
        ) : (
          <span className="nt-cog-ab-src">
            <span className="nt-cog-track nt-cog-track-thin" aria-hidden="true">
              <span
                className="nt-cog-fill nt-cog-fill-known"
                style={{
                  inlineSize: `${row.skills === 0 ? 0 : Math.round((100 * row.mastered) / row.skills)}%`,
                }}
              />
            </span>
            <span className="nt-cog-src-l">{masteredText(row.mastered, row.skills, words)}</span>
          </span>
        )}
      </span>
      <svg className="nt-cog-ab-chev" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M8 5l5 5-5 5" />
      </svg>
    </button>
  );
}

/** The line under the heading on Skills: abilities, modules, tasks, skills mastered. */
export function profileSummary(profile: Profile, words: Words): string {
  return [
    `${words.text("cognitive.profile-abilities", { count: profile.rows.length })} ${words.text(
      profile.all ? "cognitive.profile-modules" : "cognitive.profile-modules-of",
      { count: profile.chosen.length, all: profile.modules.length },
    )}`,
    words.text("cognitive.profile-tasks", { count: profile.tasks }),
    masteredText(profile.mastered, profile.skills, words),
  ].join(" · ");
}

/** The filter's button: all the modules, one by its title, or how many of them. */
export function filterText(shown: ModulesShown, words: Words): string {
  const { profile } = shown;
  if (profile.all) return words.text("cognitive.filter-all", { count: profile.modules.length });
  const [one] = profile.chosen;
  if (profile.chosen.length === 1 && one !== undefined) return shown.title(one);
  return words.text("cognitive.filter-some", {
    count: profile.chosen.length,
    all: profile.modules.length,
  });
}

/** A box of the filter's list, ticked or not. */
function Box({ on }: { readonly on: boolean }) {
  return (
    <span className="nt-cog-box" data-on={on ? "" : undefined} aria-hidden="true">
      {on ? (
        <svg viewBox="0 0 14 14" aria-hidden="true">
          <path d="M3 7.5l2.6 2.6L11 4.5" />
        </svg>
      ) : null}
    </span>
  );
}

/** The filter's list: All modules, then each module, its colour and its tasks. */
export function FilterList({
  shown,
  tasksOf,
  onChoose,
  onToggle,
}: {
  readonly shown: ModulesShown;
  readonly tasksOf: (moduleId: string) => number;
  /** All of them. */
  readonly onChoose: () => void;
  readonly onToggle: (moduleId: string) => void;
}) {
  const { words } = useLanguage();
  const { profile } = shown;
  const all = profile.modules.reduce((sum, id) => sum + tasksOf(id), 0);
  return (
    <>
      <button type="button" className="nt-cog-opt" aria-pressed={profile.all} onClick={onChoose}>
        <Box on={profile.all} />
        <span className="nt-cog-opt-all">{words.text("cognitive.filter-all-item")}</span>
        <span className="nt-cog-opt-t">
          {words.text("cognitive.profile-tasks", { count: all })}
        </span>
      </button>
      <i className="nt-cog-opt-line" aria-hidden="true" />
      {profile.modules.map((id) => {
        const ticked = !profile.all && profile.chosen.includes(id);
        return (
          <button
            key={id}
            type="button"
            className="nt-cog-opt"
            aria-pressed={ticked}
            onClick={() => onToggle(id)}
          >
            <Box on={ticked} />
            <span>
              <Dot at={colour(profile, id)} />
              {shown.title(id)}
            </span>
            <span className="nt-cog-opt-t">
              {words.text("cognitive.profile-tasks", { count: tasksOf(id) })}
            </span>
          </button>
        );
      })}
    </>
  );
}

/** The window's head and its ×: the area's name and its line. */
function DialogHead({
  id,
  title,
  line,
  lineId,
  onClose,
  className,
}: {
  readonly id: string;
  readonly title: string;
  readonly line: string;
  readonly lineId?: string;
  readonly onClose: () => void;
  readonly className: string;
}) {
  return (
    <div className="nt-cog-pop-head">
      <div className="nt-cog-pop-words">
        <h2 id={id} className={className}>
          {title}
        </h2>
        <p id={lineId} className="nt-cog-pop-line">
          {line}
        </p>
      </div>
      <IconButton value="close" className="nt-cog-x" onClick={onClose} />
    </div>
  );
}

/** An ability's window: what stands in it, by the screen's `CornerDialog`. */
export function AbilityWindow({
  row,
  shown,
  titleOf,
  actions,
  note,
  onSkills,
  onClose,
  titleId,
}: {
  readonly row: Ability;
  readonly shown: ModulesShown;
  /** A skill's title by its full ID. */
  readonly titleOf: (skill: string) => string | undefined;
  /** The goal's button, before "Skills: N of M". */
  readonly actions?: ReactNode;
  /** Under the buttons, why there is no goal's button. */
  readonly note?: string;
  readonly onSkills: () => void;
  readonly onClose: () => void;
  readonly titleId: string;
}) {
  const { language, words } = useLanguage();
  const line = [
    stepName(row.level, words),
    words.text("cognitive.of-100", { level: row.level }),
    ...(row.start === null ? [] : [words.text("cognitive.ab-ago", { level: row.start })]),
    words.text("cognitive.ab-over", { count: row.tasks }),
  ].join(" · ");
  const strongest = row.strongest === null ? undefined : (titleOf(row.strongest) ?? row.strongest);
  const hardest =
    row.hardest === null ? undefined : (titleOf(row.hardest.skill) ?? row.hardest.skill);
  return (
    <>
      <DialogHead
        id={titleId}
        title={areaTitle(row.area, language)}
        line={line}
        onClose={onClose}
        className="nt-cog-ap-title"
      />
      <div className="nt-cog-ap-mods">
        <span className="nt-cog-h">{words.text("cognitive.by-module")}</span>
        {row.parts.map((part) => (
          <div key={part.moduleId} className="nt-cog-ap-mod">
            <span>
              <Dot at={colour(shown.profile, part.moduleId)} />
              {shown.title(part.moduleId)}
            </span>
            <span className="nt-cog-track nt-cog-track-thin" aria-hidden="true">
              <span
                className="nt-cog-fill"
                data-mod={colour(shown.profile, part.moduleId)}
                style={{ inlineSize: `${part.level ?? 0}%` }}
              />
            </span>
            <span className="nt-cog-ap-meta">
              {`${
                part.pale || part.level === null
                  ? words.text("cognitive.few-tasks")
                  : stepName(part.level, words)
              } · ${part.tasks}`}
            </span>
          </div>
        ))}
      </div>
      <div className="nt-cog-ap-tiles">
        <div className="nt-cog-ap-tile">
          <span className="nt-cog-ap-tile-t">{words.text("cognitive.first-try")}</span>
          <span className="nt-cog-ap-tile-v">{`${row.firstTry}%`}</span>
        </div>
        <div className="nt-cog-ap-tile">
          <span className="nt-cog-ap-tile-t">{words.text("cognitive.hinted")}</span>
          <span className="nt-cog-ap-tile-v">{`${row.hinted}%`}</span>
        </div>
      </div>
      {strongest === undefined && hardest === undefined ? null : (
        <div className="nt-cog-ap-sk">
          {strongest === undefined ? null : (
            <span>
              <span className="nt-cog-ap-k">{words.text("cognitive.strongest")} </span>
              <b>{strongest}</b>
            </span>
          )}
          {hardest === undefined ? null : (
            <span>
              <span className="nt-cog-ap-k">{words.text("cognitive.hardest")} </span>
              <b>{hardest}</b>
              {row.hardest?.trap === undefined ? null : (
                <span className="nt-cog-ap-trap">{` — ${row.hardest.trap.description}`}</span>
              )}
            </span>
          )}
        </div>
      )}
      <div className="nt-cog-ap-acts">
        {actions}
        <button type="button" className="nt-cog-ap-btn" aria-haspopup="dialog" onClick={onSkills}>
          {words.text("cognitive.ab-skills", { mastered: row.mastered, count: row.skills })}
        </button>
      </div>
      {note === undefined ? null : <p className="nt-cog-ap-note">{note}</p>}
    </>
  );
}

/** An ability's skills: what stands in the sheet, by module chosen. */
export function SkillsList({
  row,
  shown,
  modules,
  titleId,
  subId,
  onClose,
}: {
  readonly row: Ability;
  readonly shown: ModulesShown;
  readonly modules: readonly ModuleSkills[];
  readonly titleId: string;
  readonly subId: string;
  readonly onClose: () => void;
}) {
  const { language, words } = useLanguage();
  const title = areaTitle(row.area, language);
  return (
    <>
      <div className="nt-cog-sheet-head">
        <DialogHead
          id={titleId}
          lineId={subId}
          title={title}
          line={words.text("cognitive.sheet-mastered", {
            mastered: row.mastered,
            count: row.skills,
          })}
          onClose={onClose}
          className="nt-cog-sheet-title"
        />
      </div>
      <div className="nt-cog-sheet-body">
        {modules.map((module) => (
          <section
            key={module.moduleId}
            className="nt-cog-skm"
            aria-label={shown.title(module.moduleId)}
          >
            <div className="nt-cog-skm-h">
              <Dot at={colour(shown.profile, module.moduleId)} />
              {shown.title(module.moduleId)}
              <span className="nt-cog-skm-c">
                {words.text("cognitive.module-count", {
                  mastered: module.mastered,
                  count: module.skills,
                })}
              </span>
            </div>
            {module.list.map((skill) => (
              <button
                key={skill.skill}
                type="button"
                className="nt-cog-skr"
                onClick={() => navigate(moduleMapRoute(module.moduleId))}
              >
                <span className="nt-cell-sw" aria-hidden="true">
                  <Cell status={skill.status} />
                </span>
                <span className="nt-cog-skr-w">
                  <span className="nt-cog-skr-n">{skill.title}</span>
                  {isNoTasks(skill.status) ? (
                    <span className="nt-cog-legend-sub">
                      {words.text(`home.dots-${skill.status}`)}
                    </span>
                  ) : null}
                </span>
                <span className="nt-cog-skr-st">{words.text(`skill-state.${skill.status}`)}</span>
                <svg className="nt-cog-skr-chev" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}

/**
 * The card of the profile: the filter's button where there are two modules or more, the heads,
 * and a row per ability.
 */
export function AbilityProfile({
  card,
  shown,
  open,
  onOpen,
  filter,
}: {
  readonly card: RefObject<HTMLElement | null>;
  readonly shown: ModulesShown;
  /** The area whose window or sheet is open. */
  readonly open: string | null;
  readonly onOpen: (area: string) => void;
  /** The filter's button and its list, by the screen. */
  readonly filter: ReactNode;
}) {
  const { words } = useLanguage();
  const { profile } = shown;
  const many = profile.modules.length > 1;
  return (
    <section ref={card} className="nt-cog-prof" aria-label={words.text("cognitive.abilities")}>
      {many ? <div className="nt-cog-prof-top">{filter}</div> : null}
      <Heads many={many} />
      {profile.rows.map((row) => (
        <Row
          key={row.area}
          row={row}
          shown={shown}
          open={open === row.area}
          onOpen={() => onOpen(row.area)}
        />
      ))}
    </section>
  );
}

/** The widths of the shapes of the rows' name, tag, source and chip while the map is read. */
const LOADING_ROWS = [
  ["46%", "38%", "62%", "9.375rem"],
  ["58%", "30%", "70%", "9.375rem"],
  ["52%", "44%", "56%", "4.5rem"],
  ["40%", "34%", "66%", "5rem"],
] as const;

/** The card while the map is read: the filter's shape, the heads, four rows' shapes. */
export function ProfileLoading() {
  return (
    <Loading className="nt-cog-prof">
      <div className="nt-cog-prof-top" aria-hidden="true">
        <Sk className="nt-cog-sk-filter" height="2.75rem" radius="1.375rem" />
      </div>
      <Heads many />
      {LOADING_ROWS.map(([name, tag, src, trend]) => (
        <div key={name + src} className="nt-cog-ab" aria-hidden="true">
          <span className="nt-cog-ab-name">
            <span className="nt-cog-ab-n">
              <Sk width={name} height="0.9375rem" className="nt-cog-sk-n" />
            </span>
            <span className="nt-cog-ab-tag">
              <Sk width={tag} height="0.75rem" className="nt-cog-sk-tag" />
            </span>
          </span>
          <span className="nt-cog-ab-rest">
            <span className="nt-cog-ab-lvl">
              <span className="nt-cog-ab-lw">
                <Sk width="5.25rem" height="0.875rem" className="nt-cog-sk-step" />
                <Sk width={trend} height="1.375rem" radius="0.6875rem" />
              </span>
              <span className="nt-cog-steps">
                {STEPS.map(({ step }) => (
                  <Sk key={step} className="nt-cog-seg" height="0.625rem" />
                ))}
              </span>
            </span>
            <span className="nt-cog-ab-src">
              <Sk className="nt-cog-stack" height="0.5rem" />
              <span className="nt-cog-src-l">
                <Sk width={src} height="0.75rem" className="nt-cog-sk-src" />
              </span>
            </span>
          </span>
        </div>
      ))}
    </Loading>
  );
}

/** The card's dialogs hang inside it, as far from its edges as the mockup has them. */
export const WINDOW_CORNER = { right: 18, top: 18, width: 400 } as const;
export const FILTER_CORNER = { right: 8, top: 58, width: 360 } as const;
