// A module's skill map on a screen of app: the element <novatrail-skill-map> of skill-map with the
// map read, in the screen's language — the learner's on the learner's screen, the device's in
// the section for adults —, its tiers' headings at the level the screen gives. The view is the
// screen's: the learner's, whose Practise sends the skill chosen, or the adult's, which shows more
// and chooses nothing. The element loads nothing and keeps nothing beyond
// its memory; a module with no skill graph has no map, and the screen says so. When a skill's card
// opens, the element tells it by skillopen, and where the map came with the examples of its skills,
// app gives that skill's: their text at once, each picture's place a skeleton, then the pictures as
// blob: addresses, which the CSP lets <img> take; the addresses of the skill before are let go. The
// heading of a map's screen is the module's title, here too.
import type {
  ExamplePart,
  ExampleTask,
  SkillExamples,
  SkillMapView,
} from "@altnovatrail/skill-map";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Words } from "../i18n/words.ts";
import { useOptionalPackages } from "../packages/PackagesContext.tsx";
import type { HeadingLevel } from "./jsx.ts";
import type { MapExamples, ModuleMap, OpenMap } from "./map.ts";

/** How many examples a card flips: api gives no more, and app loads the pictures of no more. */
const EXAMPLES = 3;

/** The local ID of a skill of the module by its full ID, `<module>/skill/<skill>`; none for another's. */
export function localSkill(moduleId: string, skill: string): string | undefined {
  const prefix = `${moduleId}/skill/`;
  return skill.startsWith(prefix) ? skill.slice(prefix.length) : undefined;
}

/** A statement's parts as the card shows them: each paragraph, and each picture with no address yet. */
function partsOf(task: open.Task): ExamplePart[] {
  return task.statement.flatMap((part): ExamplePart[] => {
    if (part.picture !== undefined) {
      return [
        {
          picture: null,
          alt: part.alt?.trim() ?? "",
          ...(part.width === undefined ? {} : { width: part.width }),
          ...(part.height === undefined ? {} : { height: part.height }),
        },
      ];
    }
    const text = part.text?.trim() ?? "";
    return text === "" ? [] : [{ text }];
  });
}

/**
 * The examples of the skill whose card is open, and what takes skillopen. The pictures of a skill
 * come as blobs, and their addresses are made only while its card is still the one open; a picture
 * that does not come keeps `picture: null`, and the element shows its alt. The same card opened
 * again keeps what it has; examples that come after a card opened are given to it then.
 */
function useSkillExamples(map: ModuleMap | OpenMap): {
  readonly examples: SkillExamples | null;
  readonly open: (skill: string) => void;
} {
  // A map drawn outside the packages, as a test draws it, has no files: its pictures stay their alt.
  const files = useOptionalPackages()?.files;
  const [examples, setExamples] = useState<SkillExamples | null>(null);
  /** Counts the cards opened: a load for a card no longer open makes no address. */
  const opened = useRef(0);
  const made = useRef<string[]>([]);
  /** The skill opened last, and the examples its sheet was made of. */
  const sheet = useRef<{ skill: string; from: MapExamples | undefined } | undefined>(undefined);
  const letGo = useCallback(() => {
    for (const url of made.current) URL.revokeObjectURL(url);
    made.current = [];
  }, []);
  useEffect(
    () => () => {
      opened.current += 1;
      letGo();
    },
    [letGo],
  );
  const open = useCallback(
    (skill: string) => {
      const { examples: read, manifest } = map;
      if (sheet.current?.skill === skill && sheet.current.from === read) return;
      sheet.current = { skill, from: read };
      opened.current += 1;
      const turn = opened.current;
      letGo();
      const local = manifest === undefined ? undefined : localSkill(manifest.id, skill);
      // A local ID may be a key of every object, as "constructor": only the answer's own keys count.
      const tasks =
        read === undefined || local === undefined || !Object.hasOwn(read.bySkill, local)
          ? []
          : (read.bySkill[local] ?? []).slice(0, EXAMPLES);
      if (manifest === undefined || read === undefined || tasks.length === 0) {
        setExamples(null);
        return;
      }
      const lang = manifest.languages.explanation;
      const shown: ExampleTask[] = tasks.map((task) => ({ lang, statement: partsOf(task) }));
      const paths = tasks.flatMap((task) =>
        task.statement.flatMap((part) => (part.picture === undefined ? [] : [part.picture])),
      );
      if (paths.length === 0 || files === undefined) {
        setExamples({ skill, state: "ready", tasks: shown });
        return;
      }
      setExamples({ skill, state: "loading", tasks: shown });
      const media = files.media(read.digest);
      void Promise.all(paths.map((path) => media(path).catch(() => undefined))).then((blobs) => {
        if (opened.current !== turn) return;
        const urls = blobs.map((blob) => {
          if (blob === undefined) return null;
          const url = URL.createObjectURL(blob);
          made.current.push(url);
          return url;
        });
        let next = 0;
        const loaded = shown.map((task) => ({
          ...task,
          statement: task.statement.map((part) =>
            "picture" in part ? { ...part, picture: urls[next++] ?? null } : part,
          ),
        }));
        setExamples({ skill, state: "ready", tasks: loaded });
      });
    },
    [map, files, letGo],
  );
  // Examples that came after the card opened: its skill is opened again with them.
  const latest = useRef(open);
  latest.current = open;
  useEffect(() => {
    if (map.examples !== undefined && sheet.current !== undefined) {
      latest.current(sheet.current.skill);
    }
  }, [map.examples]);
  return { examples, open };
}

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
  readonly onChoose?: (skill: string) => void;
}) {
  const { language, words } = useLanguage();
  const { examples, open } = useSkillExamples(map);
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
      examples={examples}
      onskillopen={(event) => open(event.detail.skill)}
      {...(onChoose === undefined
        ? {}
        : {
            onskillchoose: (event) => onChoose(event.detail.skill),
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
