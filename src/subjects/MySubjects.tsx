// Home: the learner's home, in the frame of the row of places. Under its heading, "Home" — the
// pseudonym is the profile's menu's —, "Tasks from my paper" across the width in one row, so that
// the modules' cards stand in the first screen: "Open camera", which opens the camera of a new page,
// and, their icons alone, "From a file", a photo or a scan of the device to the same page to pick
// the tasks on, and "Solving history", the pages kept on the device; then the modules
// connected, each a card with its title in its text language, the states of its skills
// counted by the rule of skill-map's map, the mark "in order" of a chain, the way to its map, and
// its two ways in (HomeCard.tsx): its lesson and its tasks.
// A course comes first, one card for its grades connected, showing one: the grade chosen last on
// this device, which the profile's database keeps, else the profile's own grade, else the lowest.
// There is no card of what comes next: each module starts on its own. Solve with an attempt of the
// module open goes on with it, and one of another module, or of another skill than the learner's
// own, it closes at once, asking nothing (useSolve.tsx). The tutor time is the
// frame's, its ring at the top right (TutorTime.tsx). The catalog, connecting and the licenses
// are Subjects' (SubjectsPage.tsx), which "All subjects" opens. A card's squares open their own
// legend; that the tutor is an AI is Help's and the tutor's panel's
// of the top right (Shell.tsx). It is drawn as the mockup's `home`.
import { type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useLearner } from "../account/AccountGate.tsx";
import { AskOpen, closedLine, useClosed } from "../account/Closed.tsx";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { navigate, PAPER } from "../app/router.ts";
import { Screen } from "../app/Screen.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { ReadFailed } from "../boot/Screens.tsx";
import { collator } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { photoOfFile } from "../paper/capture.ts";
import { usePaper } from "../paper/PaperContext.tsx";
import { YourPages } from "../paper/YourPages.tsx";
import type { Device } from "../storage/device.ts";
import { addProfile, openProfile } from "../storage/profile.ts";
import { type CourseInfo, connectedGrades, gradeShown, grouped } from "./courses.ts";
import { HomeCard, ModeShapes } from "./HomeCard.tsx";
import { byTitle, type ModuleCard } from "./modules.ts";
import { useLessonTiles } from "./useLessonTiles.ts";
import { useModules } from "./useModules.ts";
import { useSolve } from "./useSolve.tsx";

export interface HomeScreenProps {
  /** The modules connected, as cards; none while they come. */
  readonly connected: readonly ModuleCard[] | undefined;
  /** The courses of the profile's catalog: a course with a grade connected is one card. */
  readonly courses?: readonly CourseInfo[] | undefined;
  /** The catalog's modules of the courses' grades not connected, whose icons the list of grades shows. */
  readonly catalog?: readonly ModuleCard[] | undefined;
  /** The grade of each course chosen last on this device, by course ID. */
  readonly grades?: ReadonlyMap<string, number>;
  /** Another grade of a course chosen to be shown. */
  readonly onGrade?: (courseId: string, grade: number) => void;
  /** What the lists came to, when they did not answer. */
  readonly failure?: Failure;
  /** Asks for the lists again: offered when the names of some modules did not come. */
  readonly onRetry?: () => void;
  /** Solve on a card. */
  readonly onSolve?: (card: ModuleCard) => void;
  /** Sets a card's task skill, "" giving the choice back to the tutor. */
  readonly onTaskSkill?: (card: ModuleCard, skill: string) => void;
  /** What a card's way in came to, under its tiles. */
  readonly noteOf?: (card: ModuleCard) => ReactNode;
  /** A photo or a scan of the device chosen by "From a file". */
  readonly onFile?: (file: File) => void;
  /** The file chosen could not be read as a picture. */
  readonly unreadable?: boolean;
  /** "Solving history", beside "From a file". */
  readonly pages?: ReactNode;
}

/** The screen itself, from what its container has read. */
export function HomeScreen({
  connected,
  courses,
  catalog,
  grades,
  onGrade,
  failure,
  onRetry,
  onSolve,
  onTaskSkill,
  noteOf,
  onFile,
  unreadable = false,
  pages,
}: HomeScreenProps) {
  const { language, words } = useLanguage();
  const paper = usePaper();
  const paperId = useId();
  const connectedId = useId();
  const picker = useRef<HTMLInputElement>(null);
  const closed = useClosed("photos");
  const compare = useMemo(() => collator(language).compare, [language]);
  const profileGrade = useLearner()?.learner.grade;
  const groups =
    connected === undefined ? undefined : grouped(courses ?? [], connected, catalog ?? []);
  const mine = groups === undefined ? undefined : byTitle(groups.connected, compare);
  // A course with a grade connected, one card showing one grade, by the courses' titles.
  const own = [...(groups?.courses ?? [])]
    .sort((a, b) => compare(a.course.title, b.course.title))
    .flatMap(({ course, grades: all }) => {
      const on = connectedGrades({ course, grades: all }).flatMap(({ grade, card }) =>
        card === undefined ? [] : [{ grade, card }],
      );
      const grade = gradeShown(
        on.map((each) => each.grade),
        grades?.get(course.courseId),
        profileGrade,
      );
      const shown = on.find((each) => each.grade === grade);
      if (grade === undefined || shown === undefined) return [];
      const offered = all
        .filter((each) => !each.connected)
        .map(({ grade, moduleId, card }) => ({
          grade,
          moduleId,
          ...(card?.icon === undefined ? {} : { icon: card.icon }),
        }));
      return [
        {
          card: shown.card,
          frame: {
            course,
            grade,
            connected: on,
            offered,
            ...(profileGrade === undefined ? {} : { profileGrade }),
            onGrade: (chosen: number) => onGrade?.(course.courseId, chosen),
          },
        },
      ];
    });
  const unnamed = connected?.some((card) => card.unnamed === true) === true;
  return (
    <Screen title={words.text("home.screen")} layout="reference" unseen>
      {failure === undefined ? null : (
        <p role="alert" className="nt-error">
          {failureText(failure, words)}
        </p>
      )}
      <div className="nt-home-top">
        {/* While the consent does not name photos of pages, the camera and the file are closed: the
            line says who opens them, and the button leads there. A new page each time: the camera, whose screen says to keep names out, or a file of the
            device; and beside them the pages of the history. Where the row has no room, the
            buttons go under the words, "Open camera" as wide as the rest of the line. */}
        <section aria-labelledby={paperId} className="nt-paper">
          <span className="nt-paper-tile" aria-hidden="true">
            <Icon value="camera" />
          </span>
          <div className="nt-paper-words">
            <h2 id={paperId}>{words.text("subjects.paper")}</h2>
            <p className="nt-paper-sub">
              {words.text(
                closed === undefined ? "subjects.paper-sub" : closedLine(closed, "photos"),
              )}
            </p>
            {unreadable ? (
              <p role="alert" className="nt-error">
                {words.text("paper.unreadable")}
              </p>
            ) : null}
          </div>
          <div className="nt-paper-acts">
            {closed === undefined ? (
              <button
                type="button"
                className="nt-icon-text"
                onClick={() => {
                  paper?.clear();
                  navigate(PAPER);
                }}
              >
                <Icon value="camera" />
                {words.text("subjects.paper-open")}
              </button>
            ) : (
              <AskOpen closed={closed} className="nt-icon-text" />
            )}
            {onFile === undefined || closed !== undefined ? null : (
              <>
                <IconButton
                  value="from-file"
                  className="nt-paper-file"
                  onClick={() => picker.current?.click()}
                />
                <input
                  ref={picker}
                  type="file"
                  accept="image/jpeg,image/png,image/heic,image/webp,image/*"
                  hidden
                  tabIndex={-1}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    // The same file picked again is a change too.
                    event.currentTarget.value = "";
                    if (file !== undefined) onFile(file);
                  }}
                />
              </>
            )}
            {pages}
          </div>
        </section>
      </div>
      {unnamed && onRetry !== undefined ? (
        <div role="status">
          <p>{words.text("subjects.unnamed")}</p>
          <button type="button" onClick={onRetry}>
            {words.text("boot.retry")}
          </button>
        </div>
      ) : null}
      <section aria-labelledby={connectedId}>
        {/* Unseen: the cards say what they are, and Subjects is in the bar; the section keeps its name. */}
        <h2 id={connectedId} className="nt-hidden-label">
          {words.text("subjects.title")}
        </h2>
        {mine === undefined ? (
          failure === undefined ? (
            <CardsLoading />
          ) : null
        ) : mine.length === 0 && own.length === 0 ? (
          <p>{words.text("subjects.none")}</p>
        ) : (
          <ul className="nt-subjects">
            {own.map(({ card, frame }) => (
              <HomeCard
                key={frame.course.courseId}
                card={card}
                course={frame}
                onSolve={() => onSolve?.(card)}
                onTaskSkill={(skill) => onTaskSkill?.(card, skill)}
                note={noteOf?.(card)}
              />
            ))}
            {mine.map((card) => (
              <HomeCard
                key={card.moduleId}
                card={card}
                onSolve={() => onSolve?.(card)}
                onTaskSkill={(skill) => onTaskSkill?.(card, skill)}
                note={noteOf?.(card)}
              />
            ))}
          </ul>
        )}
      </section>
    </Screen>
  );
}

/** Two subjects' cards while they are read, in the cards' own frame. */
function CardsLoading() {
  return (
    <Loading>
      <ul className="nt-subjects" aria-hidden="true">
        {[0, 1].map((n) => (
          <li key={n} className="nt-subject">
            <article>
              <div className="nt-subject-head">
                <Sk width="3rem" height="3rem" radius="0.8125rem" />
                <div className="nt-subject-words nt-loading">
                  <div className="nt-subject-name">
                    <Sk width="13.75rem" height="1.125rem" />
                    <Sk width="6.875rem" height="1.375rem" radius="999px" />
                  </div>
                  <Sk width="10.625rem" height="0.75rem" radius="0.25rem" />
                </div>
                <div className="nt-subject-acts">
                  <Sk width="2.75rem" height="2.75rem" radius="50%" />
                </div>
              </div>
              <Sk width="9.375rem" height="1.875rem" radius="0.5rem" />
              <div className="nt-ways">
                <ModeShapes />
              </div>
            </article>
          </li>
        ))}
      </ul>
    </Loading>
  );
}

/** Home of the learner chosen: what api says is connected. */
export function MySubjects({
  profileId,
  device,
}: {
  readonly profileId: string;
  /** The device, whose database the attempt closed goes from; none in a screen's own test. */
  readonly device?: Device;
}) {
  const api = useApi();
  const { language } = useLanguage();
  const paper = usePaper();
  const modules = useModules(profileId, false, true);
  const connected = useLessonTiles(api, profileId, modules.connected, language);
  const [grades, onGrade] = useCourseGrades(profileId, device);
  const { onSolve, noteOf, fail, clear } = useSolve(profileId, device, modules.skillAsked);
  const [unreadable, setUnreadable] = useState(false);

  const setTaskSkill = modules.setTaskSkill;
  const onTaskSkill = useCallback(
    (card: ModuleCard, skill: string) => {
      clear();
      setTaskSkill(card.moduleId, skill).catch((reason: unknown) =>
        fail(card.moduleId, parseFailure(reason)),
      );
    },
    [setTaskSkill, clear, fail],
  );

  const onFile = useCallback(
    (file: File) => {
      setUnreadable(false);
      photoOfFile(file).then(
        (photo) => {
          paper?.takePhoto(photo, true);
          navigate(PAPER);
        },
        () => setUnreadable(true),
      );
    },
    [paper],
  );

  if (modules.failed !== undefined) {
    return <ReadFailed failure={modules.failed} onRetry={modules.retry} />;
  }
  return (
    <HomeScreen
      connected={connected}
      courses={modules.courses}
      catalog={modules.catalog}
      grades={grades}
      onGrade={onGrade}
      onRetry={modules.retry}
      onSolve={onSolve}
      onTaskSkill={onTaskSkill}
      noteOf={noteOf}
      onFile={onFile}
      unreadable={unreadable}
      {...(device === undefined
        ? {}
        : { pages: <YourPages profileId={profileId} device={device} /> })}
    />
  );
}

const EMPTY_GRADES: ReadonlyMap<string, number> = new Map();

/**
 * The grade of each course chosen last, as the profile's database on this device keeps it; with no
 * device, the screen's own. A choice made shows at once and is kept after.
 */
function useCourseGrades(
  profileId: string,
  device: Device | undefined,
): [ReadonlyMap<string, number>, (courseId: string, grade: number) => void] {
  // Each profile's own, so that another profile's choices never show for a moment after a switch.
  const [held, setHeld] = useState<{
    readonly profileId: string;
    readonly grades: ReadonlyMap<string, number>;
  }>({ profileId, grades: new Map() });
  const grades = held.profileId === profileId ? held.grades : EMPTY_GRADES;
  const setGrades = useCallback(
    (change: (grades: ReadonlyMap<string, number>) => ReadonlyMap<string, number>) =>
      setHeld((now) => ({
        profileId,
        grades: change(now.profileId === profileId ? now.grades : EMPTY_GRADES),
      })),
    [profileId],
  );
  // The writes of one profile in the order they were made, so that the last choice is the one kept.
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (device === undefined) return;
    let current = true;
    openProfile(device, profileId)
      .then((profile) => profile?.courseGrades())
      .then(
        (kept) => {
          // A choice made while the database was read stands over what it kept.
          if (current && kept !== undefined) setGrades((held) => new Map([...kept, ...held]));
        },
        () => {},
      );
    return () => {
      current = false;
    };
  }, [device, profileId, setGrades]);
  const choose = useCallback(
    (courseId: string, grade: number) => {
      setGrades((now) => new Map(now).set(courseId, grade));
      if (device === undefined) return;
      writes.current = writes.current.then(async () => {
        const profile =
          (await openProfile(device, profileId).catch(() => undefined)) ??
          (await addProfile(device, profileId).catch(() => undefined));
        await profile?.chooseGrade(courseId, grade).catch(() => undefined);
      });
    },
    [device, profileId, setGrades],
  );
  return [grades, choose];
}
