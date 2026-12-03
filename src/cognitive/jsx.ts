// The elements <novatrail-skill-mosaic> and <novatrail-skill-week> in React's JSX, as skill-map
// types them; the map of a week takes the mosaic's modules, its `area` and `areaselect` as the
// mosaic's selection and events, by the same rules. Its modules take the
// open views by the types of skill-map's own copy of @altnovatrail/spec, and app gives them its
// views by its own copy, so ElementTakesViews below holds the two copies to one type, both ways: a
// form that drifted between them is a type error in ci-lint. React 19 sets a property the element
// has, and listens for an event by the name after `on`, as the element sends it: lower case. `lang`,
// `heading-level` and `goal-edit` are attributes; `lang` is one of the build's languages, which the
// mosaic's own words have.

import type { GoalItem } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type {
  GetCognitiveMapResponse,
  HistoryWeek,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type {
  MosaicModule,
  NovatrailSkillMosaic,
  SkillChooseEvent,
  SkillGoalEvent,
  SkillSelectEvent,
} from "@altnovatrail/skill-map/mosaic";
import type { AreaSelectEvent, NovatrailSkillWeek } from "@altnovatrail/skill-map/week";
import type * as open from "@altnovatrail/spec/formatv0/open";
import type { Key, Ref } from "react";
import type { Language } from "../i18n/language.ts";
import type { HeadingLevel } from "../skills/jsx.ts";

/** True when each type is assignable to the other. */
type Mutual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Holds<T extends true> = T;

/** A module of the mosaic, by the types of app's copy of spec. */
export interface MosaicModuleData {
  readonly manifest: open.Manifest;
  readonly graph: open.SkillGraph;
  readonly tiers: Readonly<Record<string, number>>;
  readonly areas: Readonly<Record<string, string>>;
}

/** The element takes the views of app's copy of spec, and gives back the same: one type, both ways. */
export type ElementTakesViews = Holds<Mutual<MosaicModule, MosaicModuleData>>;

/** What app gives the element in JSX. */
export interface SkillMosaicProps {
  readonly key?: Key;
  readonly ref?: Ref<NovatrailSkillMosaic>;
  readonly modules?: readonly MosaicModuleData[];
  readonly cognitiveMap?: GetCognitiveMapResponse | null;
  readonly goal?: readonly GoalItem[];
  readonly selected?: string | null;
  /** The language of the mosaic's own words: the screen's. */
  readonly lang: Language;
  /** The level of the areas' headings, by the mosaic's place on the screen (WCAG 1.3.1). */
  readonly "heading-level"?: HeadingLevel;
  /** Whether the viewer may change the goal from a skill's window; without it, no star. */
  readonly "goal-edit"?: "open" | "pin";
  readonly onskillselect?: (event: SkillSelectEvent) => void;
  readonly onskillchoose?: (event: SkillChooseEvent) => void;
  readonly onskillgoal?: (event: SkillGoalEvent) => void;
}

/** What app gives the map of a week of the history in JSX: the same modules as the mosaic. */
export interface SkillWeekProps {
  readonly key?: Key;
  readonly ref?: Ref<NovatrailSkillWeek>;
  readonly modules?: readonly MosaicModuleData[];
  readonly week?: HistoryWeek | null;
  readonly previousWeek?: HistoryWeek | null;
  readonly goal?: readonly GoalItem[];
  readonly area?: string | null;
  /** The language of the counts and the areas' titles: the screen's. */
  readonly lang: Language;
  readonly onareaselect?: (event: AreaSelectEvent) => void;
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "novatrail-skill-mosaic": SkillMosaicProps;
      "novatrail-skill-week": SkillWeekProps;
    }
  }
}
