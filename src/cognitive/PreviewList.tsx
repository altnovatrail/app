// "The tutor will start with", the preview of a goal for the tutor as PreviewGoal gives it, in the
// goal's sheet and in Next: the first five skills toward the goal, each once, its number, the
// swatch of its state on the map, its name and, in blue, the item it leads to and its module; under
// them which items lead to no skill now and the rule of two tasks of three. While it is read, as
// many shapes as it last held; a failure, with Try again, in its place; and no skill, the words
// given. In Next a skill the map draws is a button that opens its window there.
import type { GoalPreviewSkill } from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { useRef } from "react";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { ItemView, MapSkill } from "./goal.ts";
import type { CognitiveMap } from "./read.ts";
import type { Preview } from "./usePreview.ts";

/** The skills of a preview while it is read, before any count of them is known. */
const PREVIEW_ROWS = 5;

/** The title of a skill of the preview: by the map, else by its module's graph, else its ID. */
export function previewTitle(
  read: CognitiveMap,
  skills: ReadonlyMap<string, MapSkill>,
  skill: string,
  moduleId: string,
) {
  const known = skills.get(skill);
  if (known !== undefined) return known.title;
  const module = read.modules.find((each) => each.manifest.id === moduleId);
  const id = skill.startsWith(`${moduleId}/skill/`) ? skill.slice(moduleId.length + 7) : skill;
  return module?.graph.skills[id]?.title ?? skill;
}

/** A module's title by its current version on the map, else its ID. */
export function moduleTitle(read: CognitiveMap, moduleId: string): string {
  return read.modules.find((each) => each.manifest.id === moduleId)?.manifest.title ?? moduleId;
}

export interface PreviewListProps {
  readonly read: CognitiveMap;
  readonly skills: ReadonlyMap<string, MapSkill>;
  readonly preview: Preview;
  /** The goal's items, by which those that lead to no skill now are named. */
  readonly views: readonly ItemView[];
  /** What stands in the list's place where no skill leads to the goal. */
  readonly nothing: "cognitive.preview-nothing" | "cognitive.next-nothing";
  /** The goal is empty: these words stand in the list's place, and nothing is asked. */
  readonly empty?: "cognitive.preview-empty" | undefined;
  /** A skill pressed: each the map draws is a button, which opens its window. */
  readonly onPick?: ((skill: string) => void) | undefined;
}

export function PreviewList({
  read,
  skills,
  preview,
  views,
  nothing,
  empty,
  onPick,
}: PreviewListProps) {
  const { language, words } = useLanguage();
  // As many shapes while the preview is read as it last held, so that what holds it keeps its height.
  const lastCount = useRef(PREVIEW_ROWS);
  if (preview.status === "done" && preview.skills.length > 0) {
    lastCount.current = preview.skills.length;
  }
  if (empty !== undefined) return <p className="nt-goal-empty">{words.text(empty)}</p>;
  if (preview.status === "loading") {
    return (
      <Loading className="nt-goal-qs">
        {Array.from({ length: lastCount.current }, (_, n) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the shapes never move.
          <div key={n} className="nt-goal-qi">
            <Sk width="0.75rem" height="0.8125rem" />
            <Sk className="nt-goal-qi-sw" height="var(--nt-goal-qi-sw)" />
            <span className="nt-goal-qi-w">
              <Sk width={`${50 + ((n * 17) % 35)}%`} height="0.875rem" />
              <Sk width="45%" height="0.75rem" style={{ marginBlockStart: "0.25rem" }} />
            </span>
          </div>
        ))}
      </Loading>
    );
  }
  if (preview.status === "failed") {
    return <ReadFailure failure={preview.failure} onRetry={preview.retry} />;
  }
  if (preview.skills.length === 0) {
    return <p className="nt-goal-empty">{words.text(nothing)}</p>;
  }
  const skips = views.filter((view) => view.none !== null).map((view) => view.at + 1);
  const skipNote =
    skips.length === 0
      ? ""
      : skips.length === 1
        ? words.text("cognitive.preview-skip-one", { n: skips[0] as number })
        : words.text("cognitive.preview-skip-many", {
            items: new Intl.ListFormat(language, { type: "conjunction" }).format(skips.map(String)),
          });
  // In a button its number is read with it: the button's name is all its words.
  const row = (each: GoalPreviewSkill, n: number, button: boolean) => (
    <>
      <span className="nt-goal-qi-i" aria-hidden={button ? undefined : true}>
        {n + 1}
      </span>{" "}
      <i
        className="nt-cell nt-goal-qi-sw"
        data-state={skills.get(each.skill)?.status ?? "locked"}
        aria-hidden="true"
      />
      <span className="nt-goal-qi-w">
        <span className="nt-goal-qi-n">
          {previewTitle(read, skills, each.skill, each.moduleId)}
        </span>{" "}
        <span className="nt-goal-qi-why">
          {words.text("cognitive.preview-item", {
            n: each.goalItem,
            module: moduleTitle(read, each.moduleId),
          })}
        </span>
      </span>
    </>
  );
  return (
    <>
      <ol className="nt-goal-qs">
        {preview.skills.map((each, n) =>
          // A skill the map does not draw has no window to open.
          onPick === undefined || !skills.has(each.skill) ? (
            <li key={each.skill} className="nt-goal-qi">
              {row(each, n, false)}
            </li>
          ) : (
            <li key={each.skill} className="nt-goal-q">
              <button
                type="button"
                className="nt-goal-qi"
                aria-haspopup="dialog"
                onClick={() => onPick(each.skill)}
              >
                {row(each, n, true)}
              </button>
            </li>
          ),
        )}
      </ol>
      {skipNote === "" ? null : <p className="nt-goal-fine">{skipNote}</p>}
      <p className="nt-goal-fine">{words.text("cognitive.turns")}</p>
    </>
  );
}
