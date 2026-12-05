// The element <novatrail-skill-week> in React's JSX, as skill-map types it: the map of a week of
// the history, its modules, its `area` and `areaselect`, and the goal's area. Its modules take the
// open views by the types of skill-map's own copy of @altnovatrail/spec, and app gives them its
// views by its own copy, so ElementTakesViews below holds the two copies to one type, both ways: a
// form that drifted between them is a type error in ci-lint. React 19 sets a property the element
// has, and listens for an event by the name after `on`, as the element sends it: lower case. `lang`
// is an attribute, one of the build's languages, which the element's own words have.

import type { HistoryWeek } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { MosaicModule } from "@altnovatrail/skill-map/mosaic-counts";
import type { AreaSelectEvent, NovatrailSkillWeek } from "@altnovatrail/skill-map/week";
import type * as open from "@altnovatrail/spec/formatv0/open";
import type { Key, Ref } from "react";
import type { Language } from "../i18n/language.ts";

/** True when each type is assignable to the other. */
type Mutual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Holds<T extends true> = T;

/** A module of the map of a week, by the types of app's copy of spec. */
export interface MosaicModuleData {
  readonly manifest: open.Manifest;
  readonly graph: open.SkillGraph;
  readonly tiers: Readonly<Record<string, number>>;
  readonly areas: Readonly<Record<string, string>>;
}

/** The element takes the views of app's copy of spec, and gives back the same: one type, both ways. */
export type ElementTakesViews = Holds<Mutual<MosaicModule, MosaicModuleData>>;

/** What app gives the map of a week of the history in JSX. */
export interface SkillWeekProps {
  readonly key?: Key;
  readonly ref?: Ref<NovatrailSkillWeek>;
  readonly modules?: readonly MosaicModuleData[];
  readonly week?: HistoryWeek | null;
  readonly previousWeek?: HistoryWeek | null;
  /** The code of the goal's area, whose row has the star; null with no goal. */
  readonly goal?: string | null;
  readonly area?: string | null;
  /** The language of the counts and the areas' titles: the screen's. */
  readonly lang: Language;
  readonly onareaselect?: (event: AreaSelectEvent) => void;
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "novatrail-skill-week": SkillWeekProps;
    }
  }
}
