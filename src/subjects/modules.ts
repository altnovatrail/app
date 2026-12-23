// The cards of Home's modules (ModuleService in the contract): each module by the title, the text
// language and the languages of the open view of its current version's manifest. A module with no
// current version for the learner is named by the manifest the cache keeps of an earlier version,
// or else by its ID, and shown unavailable; a manifest that cannot be had names the module by its
// ID too, and says so, so that the screen can ask again. A module whose skill graph is a chain is
// marked "in order", by the tiers of the open view of its current version's graph:
// the mark comes apart from the card, when the graph has come, so a graph slow to come holds no
// card back, and one that cannot be had marks nothing. Subjects says more of a module: the facts of
// its manifest — its subject, whom it is for, its version, authors and license — and its skills by
// tier, from the same graph. A card of Home also holds the module's task skill, the skills it
// offers for it, the tasks done of its pool and of each skill's, and the tile of its lesson. No DOM.
import type * as open from "@altnovatrail/spec/formatv0/open";
import { type KeptManifest, type OpenViews, textLanguageOf } from "../packages/views.ts";
import type { DotTier, SkillCounts, SkillStatus, TasksDone } from "./states.ts";

export interface ModuleCard {
  readonly moduleId: string;
  /** The digest of the package of its current version; none when it has none for the learner. */
  readonly digest?: string;
  /** What it is called: its manifest's title, or its ID. */
  readonly title: string;
  /**
   * The language of the title's manifest's texts, the `lang` of the title and of the module's other
   * texts on the card; none for an ID.
   */
  readonly language?: string;
  /**
   * The module's languages, as the title's manifest names them: its explanation language and those
   * of its translations; none for an ID.
   */
  readonly languages?: ModuleLanguages;
  /** The icon the title's manifest names; none where it names none, or the title is an ID. */
  readonly icon?: open.Icon;
  /** The manifest of its current version did not come: the ID stands in until a retry. */
  readonly unnamed?: true;
  /** Its current version's skill graph is a chain: the mark "in order", once it is known. */
  readonly sequential?: true;
  /** How many of its skills have each state and mark, once its map has come. */
  readonly skills?: SkillCounts;
  /** Its map is on its way: the card shows the shapes of its counts meanwhile. */
  readonly counting?: true;
  /** Its map did not come: a read of the lists again asks for it again. */
  readonly uncounted?: true;
  /** The full ID of its task skill, the learner's own for its tasks; none while the tutor chooses. */
  readonly taskSkill?: string;
  /** Its skills as the choice of the task skill offers them, once its map has come. */
  readonly picks?: SkillPicks;
  /** Its skills by tier, in the order of their cells, once its map has come. */
  readonly skillDots?: readonly DotTier[];
  /** The tasks done of its pool, each task once, once its map has come; none for an empty pool. */
  readonly tasks?: TasksDone;
  /** The tasks done of each skill whose pool is not empty, by its local ID, once its map has come. */
  readonly skillTasks?: ReadonlyMap<string, TasksDone>;
  /**
   * The lesson its tile shows, once its lessons have come; null for a module with none, and for
   * one whose lessons could not be had: its card has the tile of its tasks alone.
   */
  readonly lesson?: LessonTile | null;
  /**
   * It is a fixed set, solved on the sheet of a task from paper, as its current version's manifest
   * and the list of connected modules say: Solve opens its page of tasks.
   */
  readonly sheet?: true;
  /**
   * Of a module solved on the sheet with a current version: for each task its page holds, in the
   * page's order, whether the learner has solved it. Their number is the page's tasks.
   */
  readonly sheetSolved?: readonly boolean[];
  /** What the manifest of its current version says of it; none without a current version. */
  readonly about?: ModuleAbout;
  /** Its current version's skills by tier, once its graph has come; none for a module without one. */
  readonly skillList?: SkillList;
}

/** A skill as the choice of the task skill offers it. */
export interface SkillPick {
  /** Its full ID, as `SetTaskSkill` takes it. */
  readonly skill: string;
  readonly title: string;
  /** Its state by the rule of skill-map's map: a locked one is not to be chosen. */
  readonly status: SkillStatus;
  /**
   * Why the deployment can give the profile none of its tasks: it is not to be chosen, mastered or
   * not, and unless it is mastered this is its status too.
   */
  readonly noTasks?: NoTasks;
}

/**
 * Why a skill has no task for the profile: its tasks need the tutor, not open for the profile, or
 * it has none for this age, tutor or not.
 */
export type NoTasks = Extract<SkillStatus, "needs-tutor" | "no-tasks">;

/** The two in the order a legend and the choice of a skill name them. */
export const NO_TASKS: readonly NoTasks[] = ["needs-tutor", "no-tasks"];

/**
 * The skills of a module for the choice of its task skill: those the tutor suggests, the first
 * three due for review, then begun, then ready to start; and every skill by the
 * tiers of its graph, each tier named where the graph names it, in the graph's order.
 */
export interface SkillPicks {
  readonly suggested: readonly SkillPick[];
  readonly tiers: readonly { readonly name?: string; readonly skills: readonly SkillPick[] }[];
}

/** The lesson a module's tile shows, as `ListLessons` names it. */
export interface LessonTile {
  /** Its full ID, by which `OpenLesson` opens it. */
  readonly lesson: string;
  readonly title: string;
  /** The step to go on with, from 1: after the last task segment of its open run that ended. */
  readonly step: number;
  readonly segments: number;
  /** A run of it is open: Continue goes on with that run. */
  readonly open: boolean;
  /** The open run repeats it, passed before. */
  readonly repeat?: boolean;
  /** Every lesson of the module is passed and none is open: the tile opens none. */
  readonly done?: boolean;
  /** How many of the module's lessons are passed, and how many it has: the tile's ring. */
  readonly passed: number;
  readonly lessons: number;
  /** Each of the module's lessons as a square, in the order `ListLessons` gives them. */
  readonly squares?: readonly LessonSquare[];
}

/** A lesson of a module as its square on the card: its state, its tier and its step. */
export interface LessonSquare {
  readonly lesson: string;
  readonly title: string;
  readonly state: "passed" | "begun" | "new";
  /** Passed, and its open run repeats it: `step` is where the repeat goes on. */
  readonly repeat?: true;
  /** Its tier in the skill graph, from 1; 0 when no skill of it has a tier. */
  readonly tier: number;
  readonly step: number;
  readonly segments: number;
}

/** The facts of a module's manifest that Subjects shows, as the manifest writes them. */
export interface ModuleAbout {
  readonly subject: string;
  /** What it teaches in one line, in its text language, where the manifest says it. */
  readonly tagline?: string;
  readonly ageCategories: readonly string[];
  readonly grades: readonly number[];
  readonly version: string;
  readonly authors: readonly string[];
  readonly license: string;
}

/** A module's skills, by the tiers of its graph, each tier named where the graph names it. */
export interface SkillList {
  /** Each tier by its number from 1 — none for the skills without one —, its name and its skills. */
  readonly tiers: readonly {
    readonly tier?: number;
    readonly name?: string;
    readonly skills: readonly string[];
  }[];
  /** How many skills it has. */
  readonly count: number;
}

/**
 * The facts of a manifest that Subjects shows. The manifest is what api gave, read by its type and
 * not checked again here: one without its audience or its authors gives no facts, and its card
 * stands without them rather than not at all.
 */
export function aboutOf(manifest: open.Manifest): ModuleAbout | undefined {
  const { audience, authors } = manifest as Partial<open.Manifest>;
  if (audience?.age_categories === undefined || authors === undefined) return undefined;
  return {
    subject: manifest.subject,
    ...(manifest.tagline === undefined ? {} : { tagline: manifest.tagline }),
    ageCategories: audience.age_categories,
    grades: audience.grades ?? [],
    version: manifest.version,
    authors: authors.map((author) => author.name),
    license: manifest.license,
  };
}

/**
 * The skills of a graph by its tiers, from the first, each tier's in the order of their titles; a
 * skill with no tier — none has one in a graph whose tiers module-kit did not compute — after them.
 */
export function skillListOf(
  graph: open.SkillGraph,
  tiers: Readonly<Record<string, number>>,
  compare: (a: string, b: string) => number = (a, b) => (a < b ? -1 : a > b ? 1 : 0),
): SkillList {
  const ids = Object.keys(graph.skills);
  const by = new Map<number, string[]>();
  for (const id of ids) {
    const tier = tiers[id] ?? Number.MAX_SAFE_INTEGER;
    by.set(tier, [...(by.get(tier) ?? []), (graph.skills[id] as open.Skill).title]);
  }
  const order = [...by.keys()].sort((a, b) => a - b);
  return {
    tiers: order.map((tier) => {
      // The format numbers the tiers from 1 and names them in that order.
      const known = tier !== Number.MAX_SAFE_INTEGER;
      const name = known ? graph.tiers?.[tier - 1] : undefined;
      return {
        ...(known ? { tier } : {}),
        ...(name === undefined ? {} : { name }),
        skills: (by.get(tier) as string[]).sort(compare),
      };
    }),
    count: ids.length,
  };
}

/** A module as the catalog or the list of connected modules gives it. */
export interface ModuleRef {
  readonly moduleId: string;
  readonly packageDigest: string;
  /** The list of connected modules says it is solved on the sheet; the catalog says nothing. */
  readonly onSheet?: boolean;
  /** The list of connected modules names its task skill, empty while the tutor chooses. */
  readonly taskSkill?: string;
  /** The list of connected modules gives, of a module on the sheet, which of its page's tasks are solved. */
  readonly sheetSolved?: readonly boolean[];
}

/**
 * Whether the tiers of a skill graph make it a chain: two skills or more, each in a tier of its own
 * — anchor skills have no tier. The tiers are those module-kit computed and api gives
 * with the graph, so the mark and the map's tiers never part.
 */
export function isSequential(tiers: Readonly<Record<string, number>>): boolean {
  const each = Object.values(tiers);
  return each.length >= 2 && new Set(each).size === each.length;
}

/** What a card takes from a package's skill graph: whether it is a chain, and its skills. */
export interface GraphFacts {
  readonly sequential: boolean;
  readonly skillList?: SkillList;
}

/**
 * Whether the skill graph of a package is a chain, by its tiers, and its skills; nothing for a
 * package with no graph and for a graph that cannot be had: the card is left as it is, and nothing
 * else waits for it.
 */
export function graphFactsOf(views: OpenViews, digest: string): Promise<GraphFacts> {
  return views.get(digest, "skill-graph").then(
    (graph) =>
      graph === undefined
        ? { sequential: false }
        : {
            sequential: isSequential(graph.skillTiers),
            skillList: skillListOf(graph.view, graph.skillTiers),
          },
    () => ({ sequential: false }),
  );
}

/** Whether the skill graph of a package is a chain, by its tiers; false where it cannot be had. */
export function sequentialOf(views: OpenViews, digest: string): Promise<boolean> {
  return graphFactsOf(views, digest).then((facts) => facts.sequential);
}

/** The manifests kept of earlier versions, read once for all the cards that need them. */
type Kept = () => Promise<ReadonlyMap<string, KeptManifest>>;

/** The languages of a module: the one it is written in, and those it is translated into. */
export interface ModuleLanguages {
  readonly explanation: string;
  readonly translations: readonly string[];
}

/** A manifest's languages, the explanation language first. */
export function languagesOf(manifest: open.Manifest): ModuleLanguages {
  return {
    explanation: manifest.languages.explanation,
    translations: manifest.languages.translations ?? [],
  };
}

/** The facts of a current version's manifest, as a part of its card. */
function aboutPart(manifest: open.Manifest | undefined): { about?: ModuleAbout } {
  const about = manifest === undefined ? undefined : aboutOf(manifest);
  return about === undefined ? {} : { about };
}

/** The card of a module. */
export async function cardOf(
  views: OpenViews,
  module: ModuleRef,
  kept?: Kept,
): Promise<ModuleCard> {
  const { moduleId, packageDigest } = module;
  let read: KeptManifest | undefined;
  let unnamed = false;
  if (packageDigest === "") {
    read = (await (kept ?? (() => views.keptManifests()))().catch(() => undefined))?.get(moduleId);
  } else {
    try {
      read = await views.get(packageDigest, "manifest");
    } catch {
      unnamed = true;
    }
  }
  const manifest = read?.view;
  return {
    moduleId,
    ...(packageDigest === "" ? {} : { digest: packageDigest }),
    title: manifest?.title ?? moduleId,
    ...(read === undefined
      ? {}
      : { language: textLanguageOf(read), languages: languagesOf(read.view) }),
    ...(manifest?.icon === undefined ? {} : { icon: manifest.icon }),
    ...(unnamed ? { unnamed: true as const } : {}),
    ...(module.onSheet === true || (packageDigest !== "" && manifest?.selection === "fixed")
      ? { sheet: true as const }
      : {}),
    ...(module.onSheet === true && packageDigest !== "" && module.sheetSolved !== undefined
      ? { sheetSolved: module.sheetSolved }
      : {}),
    ...(module.taskSkill === undefined || module.taskSkill === ""
      ? {}
      : { taskSkill: module.taskSkill }),
    ...aboutPart(packageDigest === "" ? undefined : manifest),
  };
}

/** The cards of modules; the cache of earlier manifests is read once, and only if one needs it. */
export async function cardsOf(
  views: OpenViews,
  modules: readonly ModuleRef[],
): Promise<ModuleCard[]> {
  let read: Promise<ReadonlyMap<string, KeptManifest>> | undefined;
  const kept: Kept = () => {
    read ??= views.keptManifests();
    return read;
  };
  return Promise.all(modules.map((module) => cardOf(views, module, kept)));
}

/** Cards by their titles in the order of the screen's language, then by ID. */
export function byTitle(
  cards: readonly ModuleCard[],
  compare: (a: string, b: string) => number,
): ModuleCard[] {
  return [...cards].sort((a, b) => compare(a.title, b.title) || compare(a.moduleId, b.moduleId));
}
