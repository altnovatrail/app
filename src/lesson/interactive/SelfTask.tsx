// A task of a lesson's stage of practice, on the sheet of a task of a module: the attempt its
// segment has open, which the run named, or one `BeginAttempt` begins for the segment, with one key
// until it is done. A second begin of the same segment is refused as already there: the run, read
// again, names it. While the attempt is begun the sheet is its skeleton, under the window of a
// task's opening, which the sheet drawn ends, as Solve's; what failed says so, with a retry.
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useApi } from "../../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../../api/failure.ts";
import { idempotencyKey } from "../../api/keys.ts";
import { ProfilePill } from "../../app/LearnerMenu.tsx";
import { useTaskOpening } from "../../app/TaskOpening.tsx";
import { ReadFailed } from "../../boot/Screens.tsx";
import { useLanguage } from "../../i18n/LanguageContext.tsx";
import { useKeyHolder } from "../../ownkey/OwnKeyContext.tsx";
import { SheetLoading } from "../../paper/PaperScreen.tsx";
import type { Device } from "../../storage/device.ts";
import { Task } from "../../task/TaskRoute.tsx";

export interface SelfTaskProps {
  readonly profileId: string;
  readonly adult: boolean;
  readonly device: Device;
  readonly lessonRunId: string;
  /** The task segment, by its place from 1. */
  readonly segment: number;
  /** The attempt the run named open on this segment, if it did. */
  readonly held: string | undefined;
  /** The task is done: on to the lesson's next stop. */
  readonly onDone: () => void;
  readonly onLeave: () => void;
  /** What stands under the lesson's title in the top bar: its stages. */
  readonly pill: ReactNode;
  /** The lesson's title, and its heading in the top bar. */
  readonly title: string;
  readonly heading: ReactNode;
}

type Begun =
  | { readonly status: "beginning" }
  | { readonly status: "failed"; readonly failure: Failure }
  | { readonly status: "open"; readonly attemptId: string };

export function SelfTask(props: SelfTaskProps) {
  const {
    profileId,
    adult,
    device,
    lessonRunId,
    segment,
    held,
    onDone,
    onLeave,
    pill,
    title,
    heading,
  } = props;
  const api = useApi();
  const holder = useKeyHolder();
  const { language } = useLanguage();
  const [begun, setBegun] = useState<Begun>(
    held === undefined ? { status: "beginning" } : { status: "open", attemptId: held },
  );
  const [retry, setRetry] = useState(0);
  const key = useRef<string | undefined>(undefined);
  const opening = useTaskOpening();

  // The wait from the press that led here to the task on its sheet, begun again by a retry: the
  // sheet ends it as drawn, and a failure, or leaving, ends it here.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a retry and a new segment wait anew.
  useEffect(() => {
    const wait = opening.begin();
    return () => opening.end(wait);
  }, [opening, segment, retry]);
  const failed = begun.status === "failed";
  useEffect(() => {
    if (failed) opening.end();
  }, [failed, opening]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a retry begins it again.
  useEffect(() => {
    if (held !== undefined) return;
    let current = true;
    setBegun({ status: "beginning" });
    void begin().then(
      (attemptId) => {
        if (current) setBegun({ status: "open", attemptId });
      },
      (reason: unknown) => {
        if (current) setBegun({ status: "failed", failure: parseFailure(reason) });
      },
    );
    return () => {
      current = false;
    };

    async function begin(): Promise<string> {
      key.current ??= idempotencyKey();
      try {
        const answer = await api.learning.beginAttempt({
          profileId,
          idempotencyKey: key.current,
          start: { case: "segment", value: { lessonRunId, segment } },
          screenLanguage: language,
          ...holder.routeFields(profileId),
        });
        key.current = undefined;
        const attemptId = answer.attempt?.attemptId;
        if (attemptId === undefined || attemptId === "") throw new Error("api began no attempt");
        return attemptId;
      } catch (reason) {
        const failure = parseFailure(reason);
        if (failure.kind === "refused") key.current = undefined;
        if (failure.kind !== "refused" || failure.cause !== Cause.ALREADY_EXISTS) throw reason;
        const run = (
          await api.learning.getLessonRun({
            profileId,
            lessonRunId,
            screenLanguage: language,
            ...holder.routeFields(profileId),
          })
        ).run;
        const open = run?.openAttempt;
        if (open === undefined || open.segment?.segment !== segment) throw reason;
        return open.attemptId;
      }
    }
  }, [api, holder, profileId, lessonRunId, segment, held, retry, language]);

  if (begun.status === "beginning") return <SheetLoading />;
  if (begun.status === "failed") {
    return (
      <>
        <ProfilePill className="nt-home-bar" />
        <ReadFailed failure={begun.failure} onRetry={() => setRetry((n) => n + 1)} home />
      </>
    );
  }
  return (
    <Task
      key={begun.attemptId}
      profileId={profileId}
      attemptId={begun.attemptId}
      adult={adult}
      device={device}
      onAttempt={(attemptId, inPlace) => {
        // One the sheet began anew in its place goes on on the same sheet.
        if (inPlace === true) return;
        if (attemptId !== undefined && attemptId !== begun.attemptId) {
          setBegun({ status: "open", attemptId });
        }
      }}
      lesson={{ onBack: onLeave, onNext: onDone, pill, title, heading }}
    />
  );
}
