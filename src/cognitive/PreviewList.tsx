// "The tutor will start with", the preview of the goal for the tutor as PreviewGoal gives it, in
// Next: the first five skills of the goal's area, each once, its place, the swatch of its state on
// the map, its name and its module, none of them pressed; under them the rule of two tasks of three.
// While it is read, as many shapes as it last held over the same rule, so that nothing moves as the
// skills come; a failure, with Try again, in its place; and no skill, that none leads to the goal now.
import type { GoalPreviewSkill } from "@altnovatrail/contracts/novatrail/api/v1/learning_pb.js";
import { useRef } from "react";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { MapSkill } from "./goal.ts";
import type { CognitiveMap } from "./read.ts";
import type { Preview } from "./usePreview.ts";

/** The skills of a preview while it is read, before any count of them is known. */
const PREVIEW_ROWS = 5;

/** How wide the shapes of their names are, in turn. */
const PREVIEW_WIDTHS = ["58%", "72%", "52%", "66%", "80%"] as const;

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
}

export function PreviewList({ read, skills, preview }: PreviewListProps) {
  const { words } = useLanguage();
  // As many shapes while the preview is read as it last held, so that what holds it keeps its height.
  const lastCount = useRef(PREVIEW_ROWS);
  if (preview.status === "done" && preview.skills.length > 0) {
    lastCount.current = preview.skills.length;
  }
  const turns = <p className="nt-goal-fine">{words.text("cognitive.turns")}</p>;
  if (preview.status === "loading") {
    return (
      <>
        <Loading className="nt-goal-qs">
          {Array.from({ length: lastCount.current }, (_, n) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the shapes never move.
            <div key={n} className="nt-goal-qi">
              <span className="nt-goal-qi-i">
                <Sk width="0.75rem" height="0.8125rem" />
              </span>
              <Sk className="nt-goal-qi-sw" height="var(--nt-goal-qi-sw)" />
              <span className="nt-goal-qi-w">
                <Sk width={PREVIEW_WIDTHS[n % PREVIEW_WIDTHS.length]} height="0.875rem" />
                <Sk width="45%" height="0.75rem" style={{ marginBlockStart: "0.25rem" }} />
              </span>
            </div>
          ))}
        </Loading>
        {turns}
      </>
    );
  }
  if (preview.status === "failed") {
    return <ReadFailure failure={preview.failure} onRetry={preview.retry} />;
  }
  if (preview.skills.length === 0) {
    return <p className="nt-goal-empty">{words.text("cognitive.next-nothing")}</p>;
  }
  return (
    <>
      <ol className="nt-goal-qs">
        {preview.skills.map((each: GoalPreviewSkill, n) => (
          <li key={each.skill} className="nt-goal-qi">
            <span className="nt-goal-qi-i" aria-hidden="true">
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
              <span className="nt-goal-qi-why">{moduleTitle(read, each.moduleId)}</span>
            </span>
          </li>
        ))}
      </ol>
      {turns}
    </>
  );
}
