// The skill map, the learner's second way in beside Home, in the language of the learner's
// screens. `#/skill-map/<module>` is the map of a module's current version, the learner's view of
// skill-map's element, by `GetSkillMap` and the open views of its graph and manifest; once it is
// drawn, the examples of its skills, which a card opened shows, come beside it. Practise on
// the map makes the skill chosen the module's task skill, `SetTaskSkill`, and solves: `ChooseNext`
// among the module's tasks, as Solve on its card on Home, going to what the engine gives; the skill
// holds until the learner gives the choice back to the tutor on the card. The press is taken at
// once by the cover of a task's opening, its window after 0.3 s, held till the task's sheet and
// gone where nothing comes or the choice fails; each Connect is taken so too, till api answers it.
// Choosing closes the attempt open outside a lesson
// for good. Beside an anchor skill whose holding is unknown, the
// modules of the catalog that teach it are offered with Connect, `ConnectModule`, above the map, as
// the element shows no `teaching_modules`; once one is connected, the map's state is read again in
// place. The map of a module not connected — a grade's, from its tile in Subjects — is its graph
// with no state, by the version the catalog gives, and above it, in place of the hint, "Connect
// grade N", which asks first as on the tile, or Connect for a module no course names; once it is
// connected, the map is read again with its states. Above the map, "The level was set by an adult" with its day, when an adult set the
// module's level: every learner sees it. Each screen of the map is the mockup's
// `map`, in the frame of the row of places, a place of Subjects: "Subjects" back
// above the heading, the module chosen beside it, which opens the modules connected to choose
// another, and below them a white frame, which scrolls inside, with the map in it. `#/skill-map`
// alone goes to Subjects in place of itself, whose cards lead to each map.

import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import type { EngineChoice } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { Code } from "@connectrpc/connect";
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { type Failure, parseFailure } from "../api/failure.ts";
import { outcomeOf } from "../api/outcome.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { failureText, outcomeText } from "../api/words.ts";
import { BELOW_BAR } from "../app/hang.ts";
import { Icon } from "../app/Icon.tsx";
import { PopOver } from "../app/PopOver.tsx";
import { navigate, type Route, redirect, SKILL_MAP, SUBJECTS } from "../app/router.ts";
import { Screen } from "../app/Screen.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { useTaskOpening } from "../app/TaskOpening.tsx";
import { collator } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { givenOf } from "../next/choice.ts";
import { useEngine } from "../next/useEngine.ts";
import { usePackages } from "../packages/PackagesContext.tsx";
import type { Device } from "../storage/device.ts";
import { CardHeading } from "../subjects/CardHeading.tsx";
import { ConnectGrade } from "../subjects/ConnectGrade.tsx";
import { courseOf, type GradeCard } from "../subjects/courses.ts";
import {
  ModuleCardItem,
  ModuleCardList,
  ModuleCardsLoading,
  useConnectedCards,
} from "../subjects/ModuleCards.tsx";
import { ModuleTile } from "../subjects/ModuleTile.tsx";
import { byTitle, cardOf, cardsOf } from "../subjects/modules.ts";
import { useAttempt } from "../task/AttemptContext.tsx";
import { LevelSetBy } from "./Level.tsx";
import {
  examplesOf,
  type MapExamples,
  type ModuleMap,
  type OpenMap,
  offeredModules,
  openMapOf,
  readModuleMap,
} from "./map.ts";
import { MapLoading, ModuleSkillMap, mapTitle } from "./SkillMap.tsx";

/** The map of a module, by its ID. */
export function moduleMapRoute(moduleId: string): Route {
  return { screen: SKILL_MAP.screen, parts: [moduleId] };
}

export interface MapScreenProps {
  /** The screen's title, and the frame's name. */
  readonly title: string;
  /** The profile, whose modules connected the module beside the heading opens. */
  readonly profileId?: string;
  /** The module of the map, at the heading; a shape while its manifest is on its way, else none. */
  readonly module?:
    | "loading"
    | {
        readonly moduleId: string;
        readonly title: string;
        readonly language: string;
        readonly icon?: open.Icon | undefined;
      };
  readonly children?: ReactNode;
}

/**
 * The module of the map beside the heading, its tile and its title, and behind it the modules
 * connected, the one shown ticked: another's press opens its map.
 */
function ModulePicker({
  profileId,
  module,
}: {
  readonly profileId: string;
  readonly module: Exclude<NonNullable<MapScreenProps["module"]>, "loading">;
}) {
  const { language, words } = useLanguage();
  const title = words.text("skillmap.modules");
  return (
    <PopOver
      label={title}
      buttonLabel={words.text("skillmap.module", { module: module.title })}
      className="nt-module-pill"
      popClassName="nt-pop-menu nt-pop-modules"
      gap={BELOW_BAR}
      caption={
        <>
          <ModuleTile
            moduleId={module.moduleId}
            title={module.title}
            icon={module.icon}
            className="nt-tile-pill"
          />
          <span lang={module.language}>{module.title}</span>
          <span className="nt-learner-chevron">
            <Icon value="menu-open" />
          </span>
        </>
      }
    >
      {(close) => (
        <ModuleChoice
          profileId={profileId}
          current={module.moduleId}
          title={title}
          compare={collator(language).compare}
          onChosen={close}
        />
      )}
    </PopOver>
  );
}

/** The modules connected, read when the pop-over opens, each a row of the menu. */
function ModuleChoice({
  profileId,
  current,
  title,
  compare,
  onChosen,
}: {
  readonly profileId: string;
  readonly current: string;
  readonly title: string;
  readonly compare: (a: string, b: string) => number;
  readonly onChosen: () => void;
}) {
  const cards = useConnectedCards(profileId);
  return (
    <>
      <p className="nt-menu-caption">{title}</p>
      {cards.status === "failed" ? (
        <ReadFailure failure={cards.failure} onRetry={cards.retry} />
      ) : null}
      {cards.status === "loading" ? (
        <Loading>
          {[0, 1].map((n) => (
            <div key={n} className="nt-menu-loading-row">
              <Sk width="2rem" height="2rem" radius="0.625rem" />
              <Sk width="8rem" height="0.875rem" radius="0.3125rem" />
            </div>
          ))}
        </Loading>
      ) : null}
      {cards.status === "done"
        ? byTitle(cards.value, compare)
            .filter((card) => card.digest !== undefined)
            .map((card) => (
              <button
                key={card.moduleId}
                type="button"
                className="nt-menu-row nt-module-row"
                aria-pressed={card.moduleId === current}
                onClick={() => {
                  onChosen();
                  if (card.moduleId !== current) navigate(moduleMapRoute(card.moduleId));
                }}
              >
                <ModuleTile
                  moduleId={card.moduleId}
                  title={card.title}
                  icon={card.icon}
                  className="nt-tile-pill"
                />
                <span lang={card.language}>{card.title}</span>
                {card.moduleId === current ? (
                  <span className="nt-menu-tick">
                    <Icon value="ticked" />
                  </span>
                ) : null}
              </button>
            ))
        : null}
    </>
  );
}

/**
 * A screen of the map: "Subjects" back above the heading "Skill map", the module beside it, and the
 * frame, named by the title, which the keyboard scrolls by the focus of what is in it: the map's
 * tiles and Practise, the cards' buttons.
 */
export function MapScreen({ title, module, profileId, children }: MapScreenProps) {
  const { words } = useLanguage();
  return (
    <Screen
      title={title}
      heading={words.text("skillmap.title")}
      layout="map"
      above={
        <button
          type="button"
          className="nt-link nt-icon-text nt-back-link"
          onClick={() => navigate(SUBJECTS)}
        >
          <Icon value="back" />
          {words.text("nav.subjects")}
        </button>
      }
      {...(module === undefined || profileId === undefined
        ? {}
        : {
            beside:
              module === "loading" ? (
                <Sk width="11rem" height={44} radius={22} />
              ) : (
                <ModulePicker profileId={profileId} module={module} />
              ),
          })}
    >
      <section className="nt-map-frame" aria-label={title}>
        {children}
      </section>
    </Screen>
  );
}

/**
 * The modules offered beside the anchor skills whose holding is unknown, named by the manifests of
 * their current versions, which the catalog gives; one the catalog no longer gives is shown
 * unavailable, with no button. A module connected says so in place of its button.
 */
function Offered({
  profileId,
  moduleIds,
  onConnected,
}: {
  readonly profileId: string;
  readonly moduleIds: readonly string[];
  readonly onConnected: () => void;
}) {
  const api = useApi();
  const { words } = useLanguage();
  const { views } = usePackages();
  const id = useId();
  const read = useCallback(
    async (api: Api) => {
      const catalog = (await api.module.listCatalog({ profileId })).modules;
      const digests = new Map(catalog.map((module) => [module.moduleId, module.packageDigest]));
      return cardsOf(
        views,
        moduleIds.map((moduleId) => ({ moduleId, packageDigest: digests.get(moduleId) ?? "" })),
      );
    },
    [views, profileId, moduleIds],
  );
  const cards = useRequest(read);
  const opening = useTaskOpening();
  const [connected, setConnected] = useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | undefined>(undefined);
  // The line of a module connected takes the focus its button had.
  const done = useRef<string | undefined>(undefined);
  useEffect(() => {
    const moduleId = done.current;
    if (moduleId === undefined) return;
    done.current = undefined;
    document.querySelector<HTMLElement>(`[data-connected="${CSS.escape(moduleId)}"]`)?.focus();
  });
  const connect = useCallback(
    (moduleId: string) => {
      setPending(true);
      setFailure(undefined);
      const wait = opening.begin(SKILL_MAP.screen, { words: "subjects.connecting" });
      api.module
        .connectModule({ profileId, moduleId })
        .then(
          () => {
            done.current = moduleId;
            setConnected((held) => new Set([...held, moduleId]));
            onConnected();
          },
          (reason: unknown) => setFailure(parseFailure(reason)),
        )
        .finally(() => {
          setPending(false);
          opening.end(wait);
        });
    },
    [api, profileId, onConnected, opening],
  );
  let shown = <ModuleCardsLoading />;
  if (cards.status === "failed") {
    shown = <ReadFailure failure={cards.failure} onRetry={cards.retry} />;
  } else if (cards.status === "done") {
    shown = (
      <ModuleCardList
        cards={cards.value}
        onRetry={cards.retry}
        render={(card) =>
          connected.has(card.moduleId) ? (
            <li key={card.moduleId} className="nt-card">
              <CardHeading card={card} id={`${id}-${card.moduleId}`} />
              <p data-connected={card.moduleId} tabIndex={-1}>
                {words.text("skillmap.connected")}
              </p>
            </li>
          ) : (
            <ModuleCardItem
              key={card.moduleId}
              card={card}
              {...(card.digest === undefined
                ? {}
                : {
                    action: {
                      text: words.text("subjects.connect"),
                      pending,
                      onPress: () => connect(card.moduleId),
                    },
                  })}
            />
          )
        }
      />
    );
  }
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{words.text("skillmap.offered-title")}</h2>
      <p>{words.text("skillmap.offered-text")}</p>
      {failure === undefined ? null : (
        <p role="alert" className="nt-error">
          {failureText(failure, words)}
        </p>
      )}
      {shown}
    </section>
  );
}

/** The map of a module not connected, and the grade whose Connect it offers, where a course names it. */
interface OffMap {
  readonly map: OpenMap;
  /** The digest of the version the catalog gives, whose map it is. */
  readonly digest: string;
  readonly offer?: { readonly grade: GradeCard };
}

/** Whether a read failed because the module is not connected: `GetSkillMap` does not find it. */
function notConnected(failure: Failure): boolean {
  return (
    (failure.kind === "unknown" || failure.kind === "refused") && failure.code === Code.NotFound
  );
}

/**
 * The map with no state of a module the catalog gives, and the grade of a course it is; none where
 * the catalog gives no version of it.
 */
async function readOffMap(
  api: Api,
  views: ReturnType<typeof usePackages>["views"],
  profileId: string,
  moduleId: string,
): Promise<OffMap | undefined> {
  const [catalog, courses] = await Promise.all([
    api.module.listCatalog({ profileId }),
    api.module
      .listCourses({ profileId, screenLanguage: views.language })
      .catch(() => ({ courses: [] })),
  ]);
  const digest = catalog.modules.find((module) => module.moduleId === moduleId)?.packageDigest;
  if (digest === undefined || digest === "") return undefined;
  const [map, card] = await Promise.all([
    openMapOf(views, digest),
    cardOf(views, { moduleId, packageDigest: digest }),
  ]);
  const course = courses.courses
    .map(courseOf)
    .find((each) => each.grades.some((grade) => grade.moduleId === moduleId));
  const grade = course?.grades.find((each) => each.moduleId === moduleId)?.grade;
  if (course === undefined || grade === undefined) return { map, digest };
  return {
    map,
    digest,
    offer: { grade: { grade, moduleId, connected: false, card } },
  };
}

type Read =
  | { readonly status: "loading" }
  | { readonly status: "off"; readonly off: OffMap }
  | { readonly status: "failed"; readonly failure: Failure }
  | {
      readonly status: "done";
      readonly map: ModuleMap;
      /** The modules offered when the map was read: a module connected meanwhile stays on. */
      readonly offered: readonly string[];
    };

/** A read with the examples of its version beside its map; a read of another version stays as it is. */
function withExamples(read: Read, examples: MapExamples): Read {
  if (read.status === "done" && read.map.skillMap.packageDigest === examples.digest) {
    return { ...read, map: { ...read.map, examples } };
  }
  if (read.status === "off" && read.off.digest === examples.digest) {
    return { ...read, off: { ...read.off, map: { ...read.off.map, examples } } };
  }
  return read;
}

/** `#/skill-map/<module>`: the module's map, the choice of a skill on it, and the modules offered. */
function MapOfModule({
  profileId,
  moduleId,
  device,
}: {
  readonly profileId: string;
  readonly moduleId: string;
  readonly device: Device | undefined;
}) {
  const api = useApi();
  const { words } = useLanguage();
  const { views } = usePackages();
  const open = useAttempt()?.attemptId;
  const { choose, act } = useEngine(profileId, device);
  const opening = useTaskOpening();
  const [read, setRead] = useState<Read>({ status: "loading" });
  // The manifest of the module shown last: its name stays at the heading while the map is read again.
  const [named, setNamed] = useState<ModuleMap["manifest"]>(undefined);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a retry reads the map again.
  useEffect(() => {
    let current = true;
    setRead({ status: "loading" });
    // The examples of a map drawn, by its digest: a map with no graph has no card to show them.
    const addExamples = (map: ModuleMap | OpenMap, digest: string) => {
      if (map.graph === undefined) return;
      void examplesOf(views, digest).then((examples) => {
        if (current && examples !== undefined) setRead((held) => withExamples(held, examples));
      });
    };
    readModuleMap(api, views, { profileId, moduleId, action: Action.LEARNING }).then(
      (map) => {
        if (!current) return;
        setRead({ status: "done", map, offered: offeredModules(map.skillMap) });
        setNamed(map.manifest);
        addExamples(map, map.skillMap.packageDigest);
      },
      (reason: unknown) => {
        const failure = parseFailure(reason);
        const failed = () => {
          if (current) setRead({ status: "failed", failure });
        };
        if (!notConnected(failure)) return failed();
        readOffMap(api, views, profileId, moduleId).then((off) => {
          if (off === undefined) failed();
          else if (current) {
            setRead({ status: "off", off });
            setNamed(off.map.manifest);
            addExamples(off.map, off.digest);
          }
        }, failed);
      },
    );
    return () => {
      current = false;
    };
  }, [api, views, profileId, moduleId, attempt]);

  // Once a module is connected, the state is read again in place: a read that fails leaves the map
  // as it was, and the next opening reads it anew.
  const refresh = useCallback(() => {
    void api.progress.getSkillMap({ profileId, moduleId, action: Action.LEARNING }).then(
      (skillMap) =>
        setRead((held) =>
          held.status === "done" && held.map.skillMap.packageDigest === skillMap.packageDigest
            ? { ...held, map: { ...held.map, skillMap } }
            : held,
        ),
      () => {},
    );
  }, [api, profileId, moduleId]);

  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | undefined>(undefined);
  const [nothing, setNothing] = useState<EngineChoice | undefined>(undefined);

  // Practise under way: the cover takes the pointer's presses, and this the element's own.
  const running = useRef(false);

  const run = useCallback(
    (skill: string) => {
      running.current = true;
      // The press is taken at once: the clear cover, then the wait for the task, till its sheet; its
      // words are the only ones said of it.
      const wait = opening.begin();
      // The attempt open now is the one the choice closes, whatever happens to the screen meanwhile.
      const leaving = open;
      void (async () => {
        try {
          await api.module.setTaskSkill({ profileId, moduleId, skill });
          const given = await choose(moduleId, leaving);
          if (given === undefined) return opening.end(wait);
          if (givenOf(given) === "nothing") {
            opening.end(wait);
            setNothing(given);
          } else await act(given, undefined);
        } catch (reason) {
          opening.end(wait);
          setFailure(parseFailure(reason));
        }
      })().finally(() => {
        running.current = false;
      });
    },
    [open, choose, act, api, profileId, moduleId, opening],
  );

  const chosen = useCallback(
    (skill: string) => {
      if (pending || running.current) return;
      setFailure(undefined);
      setNothing(undefined);
      run(skill);
    },
    [pending, run],
  );

  // Connect from the map of a module not connected: once it is, the map is read again, with states.
  const connect = useCallback(
    (id: string) => {
      setPending(true);
      setFailure(undefined);
      const wait = opening.begin(SKILL_MAP.screen, { words: "subjects.connecting" });
      api.module
        .connectModule({ profileId, moduleId: id })
        .then(retry, (reason: unknown) => setFailure(parseFailure(reason)))
        .finally(() => {
          setPending(false);
          opening.end(wait);
        });
    },
    [api, profileId, retry, opening],
  );

  const map = read.status === "done" ? read.map : read.status === "off" ? read.off.map : undefined;
  const outcome = nothing === undefined ? undefined : outcomeOf(nothing.outcome);
  const manifest = map === undefined ? named : map.manifest;
  return (
    <MapScreen
      title={mapTitle(map, words)}
      profileId={profileId}
      {...(manifest === undefined
        ? read.status === "loading"
          ? { module: "loading" as const }
          : {}
        : {
            module: {
              moduleId,
              title: manifest.title,
              language: manifest.languages.explanation,
              icon: manifest.icon,
            },
          })}
    >
      {read.status === "failed" ? <ReadFailure failure={read.failure} onRetry={retry} /> : null}
      {read.status === "loading" ? <MapLoading /> : null}
      {read.status === "off" ? (
        <>
          <div className="nt-map-off">
            <p>{words.text("skillmap.off")}</p>
            {read.off.offer === undefined ? (
              // Not disabled while a press is under way: a disabled button would drop the focus.
              <button
                type="button"
                className="nt-icon-text"
                aria-disabled={pending}
                onClick={() => {
                  if (!pending) connect(moduleId);
                }}
              >
                <Icon value="add" />
                {words.text("subjects.connect")}
              </button>
            ) : (
              <ConnectGrade
                grade={read.off.offer.grade}
                pending={pending}
                named
                onConnect={connect}
              />
            )}
          </div>
          {failure === undefined ? null : (
            <p role="alert" className="nt-error">
              {failureText(failure, words)}
            </p>
          )}
          <ModuleSkillMap map={read.off.map} view="learner" headingLevel="2" />
        </>
      ) : null}
      {read.status === "done" ? (
        <>
          <p>{words.text("skillmap.hint")}</p>
          {/* The strings have no full stop of their own: two in one line are two sentences. */}
          <p role="status" className="nt-hint">
            {[
              nothing === undefined ? "" : words.text("next.nothing"),
              outcome === undefined ? "" : outcomeText(outcome, words),
            ]
              .filter((sentence) => sentence !== "")
              .join(". ")}
          </p>
          {failure === undefined ? null : (
            <p role="alert" className="nt-error">
              {failureText(failure, words)}
            </p>
          )}
          {read.offered.length === 0 ? null : (
            <Offered profileId={profileId} moduleIds={read.offered} onConnected={refresh} />
          )}
          <LevelSetBy skillMap={read.map.skillMap} />
          <ModuleSkillMap map={read.map} view="learner" headingLevel="2" onChoose={chosen} />
        </>
      ) : null}
    </MapScreen>
  );
}

/** The map of a module, by the route; a route of no module or of more parts goes to Subjects in place. */
export function SkillMapRoute({
  route,
  profileId,
  device,
}: {
  readonly route: Route;
  readonly profileId: string;
  /** The device, whose database an attempt closed goes from; none in a screen's own test. */
  readonly device?: Device;
}) {
  const moduleId = route.parts.length === 1 ? route.parts[0] : undefined;
  useEffect(() => {
    if (moduleId === undefined) redirect(SUBJECTS);
  }, [moduleId]);
  if (moduleId === undefined) return null;
  return <MapOfModule key={moduleId} profileId={profileId} moduleId={moduleId} device={device} />;
}
