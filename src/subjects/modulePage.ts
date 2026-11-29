// What the module page says of a module, in the screen's words but for the module's own texts: its
// header — the tagline, a line of its subject, grades, kind and explanation language, and the
// profile's progress on a connected module —, the facts, the description and the techniques of its
// catalog, the example tasks, the skills by tier with each one's state and count of tasks, and the
// facts of Information with the anchor skills it builds on. What the module has no data for is
// left out, and its block with it: one band is no scale, so neither the fact of the bands nor the
// band of an example stands; a module solved on the sheet has no skill map and no state on its
// skills, as its tasks master none. No DOM.
import anchors from "@altnovatrail/spec/format/anchors.json";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { en } from "../i18n/en.ts";
import { languageName, listFormat } from "../i18n/intl.ts";
import type { Language } from "../i18n/language.ts";
import type { Key, Words } from "../i18n/words.ts";
import type { ExampleTask, Opened, TaskCounts } from "../packages/views.ts";
import { agesOf, gradesOf, subjectOf } from "./audience.ts";
import { aboutOf, type ModuleCard } from "./modules.ts";
import { judged, MARKS, type SkillStatus, STATES } from "./states.ts";

/** How many techniques the page names before the chip of the rest. */
export const TECHNIQUES_SHOWN = 6;

/** What the page reads of a module, beside its card. */
export interface PageInput {
  /** The module's card, of Subjects: its progress and states on a connected one. */
  readonly card: ModuleCard;
  /** The module is connected to the profile. */
  readonly own: boolean;
  /** The open view of its current version's manifest. */
  readonly manifest: open.Manifest;
  /** The counts of its package's tasks, which api gives with the manifest. */
  readonly counts?: TaskCounts;
  /** Its skill graph and tiers; none for a module without one, or one that did not come. */
  readonly graph?: Opened<"skill-graph">;
  readonly techniques?: open.Techniques;
  readonly examples: readonly ExampleTask[];
  /** How many lessons it has for the profile; none for a module not connected or on the sheet. */
  readonly lessons?: number;
}

/** A fact of the strip under the header: its name, its value and a line under it. */
export interface PageFact {
  readonly name: string;
  readonly value: string;
  readonly sub?: string;
}

/** A skill as the page lists it. */
export interface PageSkill {
  readonly id: string;
  readonly title: string;
  /** Its state for the profile, on a connected module whose tasks master skills. */
  readonly status?: SkillStatus;
  /** How many of the package's tasks train it, where api counted them. */
  readonly tasks?: number;
}

/** A tier of the skills: its name, the line beside it, and its skills by title. */
export interface PageTier {
  readonly key: string;
  readonly name: string;
  /** The graph's own name of the tier, in the module's language: the name is then in its `lang`. */
  readonly named: boolean;
  readonly sub?: string;
  readonly skills: readonly PageSkill[];
}

/** An example task as its sheet shows it: its statement, and its skill, band and difficulty. */
export interface PageExample {
  readonly task: open.Task;
  readonly skill?: string;
  readonly band?: string;
  readonly difficulty: number;
}

/** A fact of Information: its name and value, and the value's `lang` where it is not the screen's. */
export interface PageInfo {
  readonly name: string;
  readonly value: string;
  readonly lang?: string;
}

export interface ModulePageView {
  readonly title: string;
  /** The module's explanation language, the `lang` of its own texts. */
  readonly language: string;
  readonly tagline?: string;
  readonly description: readonly string[];
  /** "Mathematics · Grades 1–6 · Adaptive · English". */
  readonly line: string;
  /** The profile's progress, on a connected module. */
  readonly progress?: string;
  readonly facts: readonly PageFact[];
  readonly techniques: readonly string[];
  readonly examples: readonly PageExample[];
  /** The module has more than one band: its examples say theirs. */
  readonly banded: boolean;
  readonly skillCount: number;
  readonly tiers: readonly PageTier[];
  /** The states and marks the skills show, in the order of the legend. */
  readonly legend: readonly SkillStatus[];
  /** Whether a skill shows its count of tasks. */
  readonly counted: boolean;
  readonly info: readonly PageInfo[];
  /** A connected module with a map of its own: the skill map is a way from the page. */
  readonly hasMap: boolean;
}

/** A language's name in the screen's language; a tag Intl cannot read stands for itself. */
function nameOf(tag: string, language: Language): string {
  try {
    return languageName(language, tag);
  } catch {
    return tag;
  }
}

/** The kind of a module as its card on Home names it: a fixed set, by a rubric, in order, adaptive. */
function kindOf(card: ModuleCard, words: Words): string | undefined {
  if (card.sheet === true) return words.text("home.sheet");
  if (card.skillList === undefined) return undefined;
  if (card.skillList.rubric) return words.text("skill-state.feedback-by-criteria");
  return words.text(card.sequential === true ? "home.sequential" : "home.adaptive");
}

/** The anchor skills in the vocabulary of the shared taxonomy, by ID: their English titles. */
const ANCHORS: ReadonlyMap<string, string> = new Map(
  (anchors as readonly { readonly id: string; readonly title: string }[]).map((anchor) => [
    anchor.id,
    anchor.title,
  ]),
);

/** The key of an anchor's name in the dictionaries. */
export function anchorKey(id: string): string {
  return `anchor.${id}`;
}

/** An anchor skill's name in the screen's language; one without a word, its title in the vocabulary. */
export function anchorName(id: string, words: Words): string {
  const key = anchorKey(id);
  if (Object.hasOwn(en, key)) return words.text(key as Extract<Key, `anchor.${string}`>);
  return ANCHORS.get(id) ?? id;
}

/** Whom a module is for, as the fact of the strip: its youngest age group, and the rest under it. */
function forFact(manifest: open.Manifest, words: Words, language: Language): PageFact | undefined {
  const about = aboutOf(manifest);
  if (about === undefined) return undefined;
  const [first, ...rest] = agesOf(about);
  if (first === undefined) return undefined;
  const grades = gradesOf(about, words, language);
  const sub =
    rest.length > 0
      ? words.text(`module.also-${rest.join("-") as "teen" | "adult" | "teen-adult"}`)
      : grades !== undefined
        ? grades
        : first === "adult"
          ? words.text("module.for-adult")
          : undefined;
  return {
    name: words.text("module.fact-for"),
    value: words.text(`subjects.age-${first}`),
    ...(sub === undefined ? {} : { sub }),
  };
}

/** The skills by tier: each tier named where the graph names it, its skills by title. */
function tiersOf(
  input: PageInput,
  statuses: ReadonlyMap<string, SkillStatus> | undefined,
  words: Words,
  compare: (a: string, b: string) => number,
): PageTier[] {
  const graph = input.graph;
  if (graph === undefined) return [];
  const by = new Map<number, PageSkill[]>();
  for (const [id, skill] of Object.entries(graph.view.skills)) {
    const tier = graph.skillTiers[id] ?? Number.MAX_SAFE_INTEGER;
    const status = statuses?.get(id);
    const tasks = input.counts?.bySkill[id] ?? (input.counts === undefined ? undefined : 0);
    by.set(tier, [
      ...(by.get(tier) ?? []),
      {
        id,
        title: skill.title,
        ...(status === undefined ? {} : { status }),
        ...(tasks === undefined ? {} : { tasks }),
      },
    ]);
  }
  return [...by.keys()]
    .sort((a, b) => a - b)
    .map((tier) => {
      const known = tier !== Number.MAX_SAFE_INTEGER;
      // The format numbers the tiers from 1 and names them in that order.
      const own = known ? graph.view.tiers?.[tier - 1] : undefined;
      const number = known ? words.text("subjects.tier", { tier }) : undefined;
      return {
        key: known ? String(tier) : "none",
        name: own ?? number ?? words.text("module.tier-none"),
        named: own !== undefined,
        ...(own !== undefined && number !== undefined ? { sub: number } : {}),
        skills: (by.get(tier) as PageSkill[]).sort((a, b) => compare(a.title, b.title)),
      };
    });
}

/** The state of each skill for the profile, by its local ID, from the card's choice of skills. */
function statusesOf(card: ModuleCard): ReadonlyMap<string, SkillStatus> | undefined {
  if (card.picks === undefined) return undefined;
  const prefix = `${card.moduleId}/skill/`;
  return new Map(
    card.picks.tiers.flatMap((tier) =>
      tier.skills.map((pick) => [pick.skill.slice(prefix.length), pick.status] as const),
    ),
  );
}

/** The profile's progress on a connected module: tasks solved on the sheet, else skills mastered. */
function progressOf(card: ModuleCard, words: Words): string | undefined {
  if (card.sheet === true) {
    const solved = card.sheetSolved;
    return solved === undefined || solved.length === 0
      ? undefined
      : words.text("home.sheet-solved", {
          solved: solved.filter(Boolean).length,
          count: solved.length,
        });
  }
  const counts = card.skills;
  if (counts === undefined) return undefined;
  const all = judged(counts);
  if (all === 0) return words.text("subjects.rubric", { count: counts["feedback-by-criteria"] });
  // Those due for review are mastered once: the review keeps them so.
  const mastered = counts.mastered + counts["time-to-review"];
  const going = counts["in-progress"];
  return going > 0
    ? words.text("module.progress-going", { mastered, count: all, going })
    : words.text("module.progress", { mastered, count: all });
}

/** The facts of the strip: bands, skills, tasks, lessons, whom it is for and its language. */
function factsOf(
  input: PageInput,
  skillCount: number,
  tierCount: number,
  words: Words,
  language: Language,
): PageFact[] {
  const { manifest, card } = input;
  const bands = manifest.bands ?? [];
  const facts: PageFact[] = [];
  if (bands.length > 1) {
    facts.push({
      name: words.text("module.fact-bands"),
      value: String(bands.length),
      sub: bands.map((band) => band.title).join(" · "),
    });
  }
  if (skillCount > 0) {
    facts.push({
      name: words.text("module.fact-skills"),
      value: String(skillCount),
      sub: words.text("module.fact-tiers", { count: tierCount }),
    });
  }
  if (input.counts !== undefined && input.counts.tasks > 0) {
    facts.push({
      name: words.text("module.fact-tasks"),
      value: String(input.counts.tasks),
      sub: words.text(card.sheet === true ? "module.fact-in-order" : "module.fact-difficulty"),
    });
  }
  if (input.lessons !== undefined && input.lessons > 0) {
    facts.push({
      name: words.text("module.fact-lessons"),
      value: String(input.lessons),
      sub: words.text("module.fact-lessons-sub", { count: input.lessons }),
    });
  }
  const audience = forFact(manifest, words, language);
  if (audience !== undefined) facts.push(audience);
  const tag = manifest.languages.explanation;
  facts.push({
    name: words.text("module.fact-language"),
    value: (tag.split("-")[0] ?? tag).toUpperCase(),
    sub: nameOf(tag, language),
  });
  return facts;
}

/** Information: the version, authors, license, whom it is for, its language and what it builds on. */
function infoOf(manifest: open.Manifest, words: Words, language: Language): PageInfo[] {
  const about = aboutOf(manifest);
  const info: PageInfo[] = [
    { name: words.text("subjects.about-version"), value: manifest.version },
  ];
  if (about !== undefined) {
    info.push({
      name: words.text("subjects.about-authors"),
      value: listFormat(language, { type: "conjunction" }).format(about.authors),
    });
  }
  info.push({ name: words.text("subjects.about-license"), value: manifest.license, lang: "en" });
  if (about !== undefined) {
    const ages = agesOf(about).map((age) => words.text(`subjects.age-${age}`));
    const grades = gradesOf(about, words, language);
    info.push({
      name: words.text("subjects.about-for"),
      value: [listFormat(language, { type: "unit" }).format(ages), ...(grades ? [grades] : [])]
        .filter((part) => part !== "")
        .join(" · "),
    });
  }
  info.push({
    name: words.text("subjects.about-language"),
    value: nameOf(manifest.languages.explanation, language),
  });
  const builds = manifest.dependencies ?? [];
  if (builds.length > 0) {
    info.push({
      name: words.text("module.builds-on"),
      value: listFormat(language, { type: "conjunction" }).format(
        builds.map((id) => anchorName(id, words)),
      ),
    });
  }
  return info;
}

/** The module page of a module, from what was read of it. */
export function pageOf(
  input: PageInput,
  words: Words,
  language: Language,
  compare: (a: string, b: string) => number,
): ModulePageView {
  const { card, own, manifest } = input;
  // An api that does not count the tasks yet answers 0, as a package with none: neither is counted.
  if (input.counts !== undefined && input.counts.tasks === 0) {
    const { counts: _none, ...rest } = input;
    return pageOf(rest, words, language, compare);
  }
  const statuses = own && card.sheet !== true ? statusesOf(card) : undefined;
  const tiers = tiersOf(input, statuses, words, compare);
  const skillCount = tiers.reduce((sum, tier) => sum + tier.skills.length, 0);
  const about = aboutOf(manifest);
  const grades = about === undefined ? undefined : gradesOf(about, words, language);
  const kind = kindOf(card, words);
  const line = [
    subjectOf(manifest.subject, words),
    ...(grades === undefined ? [] : [grades]),
    ...(kind === undefined ? [] : [kind]),
    nameOf(manifest.languages.explanation, language),
  ].join(" · ");
  const bands = manifest.bands ?? [];
  const banded = bands.length > 1;
  const titles = input.graph?.view.skills;
  const examples = input.examples.map((example): PageExample => {
    const skill = example.skillIds
      .map((id) => titles?.[id]?.title)
      .filter((title): title is string => title !== undefined)
      .join(", ");
    const band = banded ? bands.find((each) => each.id === example.bandId)?.title : undefined;
    return {
      task: example.task,
      ...(skill === "" ? {} : { skill }),
      ...(band === undefined ? {} : { band }),
      difficulty: example.difficulty,
    };
  });
  const shown = new Set(tiers.flatMap((tier) => tier.skills.map((skill) => skill.status)));
  const progress = own ? progressOf(card, words) : undefined;
  return {
    title: manifest.title,
    language: manifest.languages.explanation,
    ...(manifest.tagline === undefined ? {} : { tagline: manifest.tagline }),
    description: manifest.description ?? [],
    line,
    ...(progress === undefined ? {} : { progress }),
    facts: factsOf(input, skillCount, tiers.length, words, language),
    techniques: Object.values(input.techniques?.techniques ?? {})
      .map((technique) => technique.title)
      .sort(compare),
    examples,
    banded,
    skillCount,
    tiers,
    legend: [...STATES, ...MARKS].filter((status) => shown.has(status)),
    counted: input.counts !== undefined,
    info: infoOf(manifest, words, language),
    hasMap: own && card.digest !== undefined && card.sheet !== true,
  };
}
