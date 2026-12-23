// The shell of the app: the home of the learner chosen is Home, `#/subjects` the catalog of
// the server, `#/subjects/<module>` a module's page over it, `#/task` the sheet of the attempt they have open, `#/lesson` the player
// of the lesson run they chose, `#/lessons/<module>` a module's lessons, `#/skill-map/<module>` a
// module's skill map, the second way in, `#/cognitive-map` every skill across the modules by
// areas, and `#/paper` the camera and the tasks of a page photographed. The attempt open
// and the lesson runs open are the learner's in memory, from what GetAccount named. The bar and the
// screens are in the language of the learner's profile, else the device's; the buttons of the
// device's language are on the sign-in screen and in the section for adults. Home, a module's
// lessons, Subjects, the skill map and the cognitive map stand in the mockup's frame: the row of places, or the phone's tab bar,
// and at the top right the tutor, the notifications and the profile's menu; the lesson has the
// pill in its own top bar, the sheets of a task the bar of their own, and
// any other screen of a learner the bar that names them and switches, opens the section for adults
// or signs out. The voicing of the screens is the learner's profile's and this device's, and
// speech stops when the screen changes. With no learner — a screen's own test — the home
// is a bare screen.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { useEffect } from "react";
import { type Learner, useLearner } from "../account/AccountGate.tsx";
import { useStorage } from "../boot/Boot.tsx";
import { CognitiveMapRoute } from "../cognitive/CognitiveMapScreen.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { LessonProvider, useLessons } from "../lesson/LessonContext.tsx";
import { LessonRoute } from "../lesson/LessonRoute.tsx";
import { PaperProvider } from "../paper/PaperContext.tsx";
import { PaperScreen } from "../paper/PaperScreen.tsx";
import { SkillMapRoute } from "../skills/SkillMapScreen.tsx";
import { LessonsRoute } from "../subjects/LessonsScreen.tsx";
import { MySubjects } from "../subjects/MySubjects.tsx";
import { SubjectsPage } from "../subjects/SubjectsPage.tsx";
import { AttemptProvider, useAttempt } from "../task/AttemptContext.tsx";
import { TaskRoute } from "../task/TaskRoute.tsx";
import { VoicingProvider } from "../voice/VoicingContext.tsx";
import type { Route } from "./router.ts";
import {
  ADULTS,
  COGNITIVE_MAP,
  HOME,
  LESSON,
  LESSONS,
  navigate,
  PAPER,
  SKILL_MAP,
  SUBJECTS,
  TASK,
  useRoute,
} from "./router.ts";
import { Screen } from "./Screen.tsx";
import { type Place, ShellBar } from "./Shell.tsx";
import { TaskOpeningProvider } from "./TaskOpening.tsx";

/** The place of the row of places a screen stands in; none for a screen outside the frame. */
function placeOf(screen: string): Place | undefined {
  if (screen === HOME.screen || screen === LESSONS.screen) return "home";
  if (screen === SUBJECTS.screen || screen === SKILL_MAP.screen) return "subjects";
  if (screen === COGNITIVE_MAP.screen) return "cognitive";
  return undefined;
}

/**
 * Who is learning, and the buttons to switch the learner, to open the section for adults or to sign
 * out, by the route's screen: none in the frame of the row of places, whose top right
 * holds the profile's menu, none in a lesson, whose bar holds the pill, none on the sheet of a
 * task and on the screens of a task from paper, and the bar of buttons on any other; none with no
 * learner.
 */
export function LearnerBar() {
  const chosen = useLearner();
  const { screen } = useRoute();
  const { words } = useLanguage();
  if (
    chosen === undefined ||
    placeOf(screen) !== undefined ||
    screen === LESSON.screen ||
    screen === TASK.screen ||
    screen === PAPER.screen
  ) {
    return null;
  }
  return (
    <header className="nt-bar">
      <p>{chosen.learner.pseudonym}</p>
      <button type="button" className="nt-secondary" onClick={chosen.switchLearner}>
        {words.text("learner.switch")}
      </button>
      <button type="button" className="nt-secondary" onClick={() => navigate(ADULTS)}>
        {words.text("adults.title")}
      </button>
      <button type="button" className="nt-secondary" onClick={chosen.signOut}>
        {words.text("signout.button")}
      </button>
    </header>
  );
}

/**
 * On a task, a lesson or the camera api may end the goal: the account the session read is no longer
 * the frame's, and the bell of the frame that opens after reads its own. A task's route with no
 * attempt open, as a lesson's with none chosen, only sends the learner Home, where nothing has
 * changed: the reading stays for the frame there.
 */
function ReadingSpent({ screen }: { readonly screen: string }) {
  const takeAccount = useLearner()?.takeAccount;
  const attempt = useAttempt()?.attemptId;
  const lesson = useLessons()?.chosen;
  const spent =
    screen === PAPER.screen ||
    (screen === TASK.screen && attempt !== undefined) ||
    (screen === LESSON.screen && lesson !== undefined);
  useEffect(() => {
    if (spent) takeAccount?.();
  }, [spent, takeAccount]);
  return null;
}

/** The screens of a learner chosen, by the route, with the voicing of the learner's profile. */
function LearnerScreens({ route, chosen }: { readonly route: Route; readonly chosen: Learner }) {
  const { device } = useStorage();
  const { learner } = chosen;
  const adult = learner.ageCategory === "adult";
  return (
    <VoicingProvider
      profile={learner}
      device={device}
      place={[route.screen, ...route.parts].join("/")}
      onSaved={chosen.onSaved}
      onFailed={chosen.onFailed}
    >
      <LearnerRoutes route={route} learner={learner} adult={adult} />
    </VoicingProvider>
  );
}

/**
 * The screen of the route, for the learner chosen: in the frame of the row of places where it is
 * one of its places, inside the learner's attempt, lessons and pages, which its tutor's panel leads
 * to.
 */
function LearnerRoutes({
  route,
  learner,
  adult,
}: {
  readonly route: Route;
  readonly learner: Profile;
  readonly adult: boolean;
}) {
  const { device } = useStorage();
  const place = placeOf(route.screen);
  return (
    <AttemptProvider learner={learner}>
      <LessonProvider learner={learner}>
        <ReadingSpent screen={route.screen} />
        <PaperProvider profileId={learner.profileId} device={device}>
          <TaskOpeningProvider>
            {route.screen === "task" ? (
              <TaskRoute profileId={learner.profileId} adult={adult} />
            ) : route.screen === "lesson" ? (
              <LessonRoute profileId={learner.profileId} adult={adult} />
            ) : route.screen === PAPER.screen ? (
              <PaperScreen profileId={learner.profileId} adult={adult} />
            ) : (
              <div className="nt-shell">
                {/* A module page stands over Subjects and the row of places alike. */}
                <ShellBar
                  place={place ?? "home"}
                  inert={route.screen === SUBJECTS.screen && route.parts.length > 0}
                />
                {route.screen === SKILL_MAP.screen ? (
                  <SkillMapRoute route={route} profileId={learner.profileId} device={device} />
                ) : route.screen === COGNITIVE_MAP.screen ? (
                  <CognitiveMapRoute route={route} learner={learner} device={device} />
                ) : route.screen === LESSONS.screen ? (
                  <LessonsRoute route={route} profileId={learner.profileId} />
                ) : route.screen === SUBJECTS.screen ? (
                  <SubjectsPage
                    profileId={learner.profileId}
                    device={device}
                    {...(route.parts[0] === undefined ? {} : { moduleId: route.parts[0] })}
                  />
                ) : (
                  <MySubjects profileId={learner.profileId} device={device} />
                )}
              </div>
            )}
          </TaskOpeningProvider>
        </PaperProvider>
      </LessonProvider>
    </AttemptProvider>
  );
}

export function App() {
  const route = useRoute();
  const chosen = useLearner();
  const { words } = useLanguage();
  if (chosen === undefined) {
    return (
      <div data-screen={route.screen}>
        <Screen title={words.text("home.title")} />
      </div>
    );
  }
  return (
    <>
      <LearnerBar />
      <div data-screen={route.screen}>
        <LearnerScreens key={chosen.learner.profileId} route={route} chosen={chosen} />
      </div>
    </>
  );
}
