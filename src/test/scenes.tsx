// Screens of app with synthetic data and no api behind them, for where the whole app cannot be
// walked: the simulators of iOS, whose page ios/test/scenes.html shows them one after another, and
// the tests of the window that turns and of the keyboard. Nothing of the test runner is in here.
import { ProfileSchema } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { create } from "@bufbuild/protobuf";
import type { ComponentProps, ReactNode } from "react";
import { LearnerProvider } from "../account/AccountGate.tsx";
import { InviteScreen } from "../account/InviteScreen.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { ShellBar } from "../app/Shell.tsx";
import { type ModuleSide, Solve } from "../paper/Solve.tsx";
import { HomeScreen } from "../subjects/MySubjects.tsx";
import { walkFixture } from "./walk.tsx";

const STATEMENT = "How many dots are there in row 10?";

const TASK: open.Task = {
  id: "dots",
  statement: [{ text: STATEMENT }],
  canvas: { kind: "handwriting_sheet", grid: "squares" },
  givens: ["Row 1 has 2 dots."],
  items: [{ answer_slots: [{ binding: "anywhere" }] }],
};

const WHOLE = { ymin: 0, xmin: 0, ymax: 1000, xmax: 1000 };

const LEARNER = {
  learner: create(ProfileSchema, {
    profileId: "p1",
    pseudonym: "Comet",
    avatar: "rocket",
    ageCategory: "under_13",
    country: "US",
  }),
  switchLearner: () => {},
  signOut: () => {},
  openLegal: () => {},
  onSaved: () => {},
  onFailed: () => {},
};

/** The picture of the task's statement on the tracing paper. */
export async function statementPicture(height = 200): Promise<Blob> {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width: 960, height });
  const drawing = canvas.getContext("2d");
  if (drawing === null) throw new Error("no canvas to draw on");
  drawing.fillStyle = "white";
  drawing.fillRect(0, 0, canvas.width, canvas.height);
  drawing.fillStyle = "black";
  drawing.font = "48px sans-serif";
  drawing.fillText(STATEMENT, 32, 112);
  return new Promise((done, failed) => {
    canvas.toBlob((blob) => (blob === null ? failed(new Error("no picture")) : done(blob)));
  });
}

/** The sheet of a task of a module written by hand, with the tutor's field by Ask. */
export function taskSheet(
  crop: Blob,
  onKeep: ComponentProps<typeof Solve>["onKeep"] = () => {},
  answers: Pick<ModuleSide, "options" | "optionsOpen"> = {},
): ReactNode {
  return (
    <ApiProvider value={{} as Api}>
      <Solve
        profileId="p1"
        adult={false}
        tasks={[{ id: "module", frame: WHOLE, drawn: false, picked: true }]}
        begun={[
          { attemptId: "a1", taskId: "module", frame: WHOLE, drawn: false, crop, history: [] },
        ]}
        onKeep={onKeep}
        onRenew={() => new Promise(() => {})}
        onHome={() => {}}
        module={{
          task: TASK,
          writes: true,
          language: "en",
          catalog: undefined,
          pill: null,
          onSolved: () => {},
          onNext: () => {},
          nexting: false,
          ...answers,
        }}
      />
    </ApiProvider>
  );
}

/** The code of an invitation, its fields on the sky. */
export function inviteCode(): ReactNode {
  return (
    <InviteScreen
      texts={{ status: "loading", retry: () => {} }}
      onCreate={async () => "done"}
      onLegal={() => {}}
      onSignOut={() => {}}
    />
  );
}

/** Home of a child with nothing connected, in the frame of its bar. */
export function home(): ReactNode {
  return (
    <ApiProvider value={{} as Api}>
      <LearnerProvider value={LEARNER}>
        <div className="nt-shell">
          <ShellBar place="home" />
          <HomeScreen connected={[]} />
        </div>
      </LearnerProvider>
    </ApiProvider>
  );
}

/** The screens the simulators show, by their names, in order. */
export const SCENES: Readonly<Record<string, () => Promise<ReactNode>>> = {
  code: async () => inviteCode(),
  home: async () => home(),
  sheet: async () => taskSheet(await statementPicture()),
  lesson: async () => walkFixture().element,
};
