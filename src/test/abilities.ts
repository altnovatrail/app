// The pairs of an area and a module the screens' tests have GetAbilityProfile answer with, and the
// profile drawn from them.
import type {
  AbilityTrapSchema,
  ModuleAbility,
  ModuleAbilitySchema,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { MessageInitShape } from "@bufbuild/protobuf";
import { vi } from "vitest";

export type AbilityInit = MessageInitShape<typeof ModuleAbilitySchema>;

/** Any field of a pair, its trap as the router takes it. */
type Fields = Partial<Omit<ModuleAbility, "$typeName" | "$unknown" | "hardestTrap">> & {
  readonly hardestTrap?: MessageInitShape<typeof AbilityTrapSchema>;
};

/**
 * A pair of `tasks` tasks at `level`, its band 6 either way, its level at the window's start 10
 * lower on all of them, 2 skills of 4 mastered, a quarter of its tasks right at the first try and
 * none with a hint; `more` in place of any of it.
 */
export function ability(
  area: string,
  moduleId: string,
  level: number,
  tasks: number,
  more: Fields = {},
): AbilityInit {
  return {
    area,
    moduleId,
    taskCount: tasks,
    level,
    levelLow: Math.max(0, level - 6),
    levelHigh: Math.min(100, level + 6),
    windowStartLevel: level - 10,
    windowStartTaskCount: tasks,
    masteredSkills: 2,
    skillCount: 4,
    firstTryTasks: Math.floor(tasks / 4),
    hintedTasks: 0,
    ...more,
  };
}

/** The card of the profile of abilities once it has drawn its rows, the map read. */
export function drawnProfile(): Promise<HTMLElement> {
  return vi.waitFor(() => {
    const card = document.querySelector<HTMLElement>(".nt-cog-prof:not([aria-busy])");
    if (card?.querySelector("button.nt-cog-ab") == null) throw new Error("no rows yet");
    return card;
  });
}
