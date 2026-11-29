// A module's skill map on a screen of app: the element <novatrail-skill-map> of skill-map with the
// map read, in the screen's language — the learner's on the learner's screen, the device's in
// the section for adults —, its tiers' headings at the level the screen gives. The view is the
// screen's: the learner's, whose Practise sends the skill chosen, or the adult's, which shows more
// and chooses nothing. The element loads nothing and keeps nothing beyond
// its memory; a module with no skill graph has no map, and the screen says so. The heading of a
// map's screen is the module's title, here too.
import type { SkillMapView } from "@altnovatrail/skill-map";
import type { CSSProperties } from "react";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Words } from "../i18n/words.ts";
import type { HeadingLevel } from "./jsx.ts";
import type { ModuleMap, OpenMap } from "./map.ts";

/** The title of a module's map, "Skill map: {module}", or "Skill map" while its manifest is unknown. */
export function mapTitle(map: ModuleMap | OpenMap | undefined, words: Words): string {
  const manifest = map?.manifest;
  return manifest === undefined
    ? words.text("skillmap.title")
    : words.text("skillmap.module-title", { module: manifest.title });
}

export function ModuleSkillMap({
  map,
  view,
  headingLevel,
  onChoose,
}: {
  /** The map read, or one with no state, of a module not connected. */
  readonly map: ModuleMap | OpenMap;
  readonly view: SkillMapView;
  readonly headingLevel: HeadingLevel;
  /** The full ID of the skill the learner chose, for ChooseNext; the learner's view alone sends it. */
  readonly onChoose?: (skill: string, from: HTMLElement | undefined) => void;
}) {
  const { language, words } = useLanguage();
  const { graph, manifest, skillMap } = map;
  if (graph === undefined || manifest === undefined) return <p>{words.text("skillmap.none")}</p>;
  return (
    <novatrail-skill-map
      view={view}
      lang={language}
      heading-level={headingLevel}
      graph={graph.view}
      tiers={graph.skillTiers}
      manifest={manifest}
      skillMap={skillMap}
      {...(onChoose === undefined
        ? {}
        : {
            // The element sends the event from itself; the button pressed, Practise, is the focus in
            // its open shadow tree, if a press focused it — Safari's tap does not.
            onskillchoose: (event) => {
              const host = event.target instanceof Element ? event.target : undefined;
              const focused = host?.shadowRoot?.activeElement;
              onChoose(event.detail.skill, focused instanceof HTMLElement ? focused : undefined);
            },
          })}
    />
  );
}

/** The widths of the tiles of a map's tiers while it is read as bands, none alike in a band: their keys. */
const BANDS = [
  ["7.5rem", "9rem", "6.5rem"],
  ["8.5rem", "7rem"],
  ["6rem", "9.5rem", "8rem", "7rem"],
] as const;

/**
 * A map while it is read, as the element draws it: its tiers' headings and tiles — as columns
 * where the frame holds three, each tile the column's width, and otherwise as bands whose tiles
 * wrap, each of its own width.
 */
export function MapLoading() {
  return (
    <Loading className="nt-map-loading-frame">
      <div className="nt-map-loading-tiers">
        {BANDS.map((tiles) => (
          <div key={tiles.join()} className="nt-map-loading">
            <Sk width="8rem" height="1.125rem" radius="0.3125rem" />
            <div className="nt-map-loading-tiles">
              {tiles.map((width) => (
                <Sk
                  key={width}
                  className="nt-map-loading-tile"
                  height="3.375rem"
                  radius="1rem"
                  style={{ "--nt-tile-width": width } as CSSProperties}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}

/**
 * The heading of a module's map in its top bar, as the mockup's title: "Skill map" and, on a
 * line under it, the module's title in its own language. The screen names the heading by its
 * title, "Skill map: {module}", where the eye has the line break.
 */
export function MapBarHeading({ map }: { readonly map: ModuleMap | undefined }) {
  const { words } = useLanguage();
  const manifest = map?.manifest;
  return (
    <>
      <span className="nt-top-title">{words.text("skillmap.title")}</span>
      {manifest === undefined ? null : (
        <span className="nt-top-sub" lang={manifest.languages.explanation}>
          {manifest.title}
        </span>
      )}
    </>
  );
}
