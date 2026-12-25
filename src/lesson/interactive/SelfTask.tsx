// A task of a lesson's stage of practice, on the sheet of a task of a module: the attempt its
// segment has open, which the run named, or one `BeginAttempt` begins for the segment, with one key
// until it is done. A second begin of the same segment is refused as already there: the run, read
// again, names it. A begin refused as the segment is not to be begun — it ended on another device, its
// task is stopped, or a task before it has not ended — is the lesson's: it leaves the task for where the run stands. An attempt
// closed elsewhere is begun again so too, by the segment: begun by the attempt before, it would stand
// outside the lesson, and its right answer would end no segment. While the attempt is begun the sheet
// is its skeleton, under the window of a task's opening, which the sheet drawn ends, as Solve's; what
// failed says so, with a retry.
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useApi } from "../../api/ApiContext.tsx";
import { ApiError, type Failure, parseFailure } from "../../api/failure.ts";
import { idempotencyKey } from "../../api/keys.ts";
import { ProfilePill } from "../../app/LearnerMenu.tsx";
import { useTaskOpening } from "../../app/TaskOpening.tsx";
import { ReadFailed } from "../../boot/Screens.tsx";
import { useLanguage } from "../../i18n/LanguageContext.tsx";
import { useKeyHolder } from "../../ownkey/OwnKeyContext.tsx";
import type { SegmentAttempt } from "../../paper/ModuleSheet.tsx";
import { SheetLoading } from "../../paper/PaperScreen.tsx";
import type { Device } from "../../storage/device.ts";
import { Task } from "../../task/TaskRoute.tsx";
import { type Over, overSaid } from "../run.ts";

export interface SelfTaskProps {
  readonly profileId: string;
  readonly adult: boolean;
  readonly device: Device;
  readonly lessonRunId: string;
  /** The task segment, by its place from 1. */
  readonly segment: number;
  /** The attempt the run named open on this segment, if it did. */
  readonly held: string | undefined;
  /**
   * The segment is not to be begun, these task segments over — "unsaid" when the refusal names
   * none: the lesson leaves the task for where its run stands, if it stands elsewhere. But a task
   * begun `again`, whose screen is before the learner, it does not take away as stopped: it answers
   * so, for the screen to say it and lead on.
   */
  readonly onUnavailable: (over: Over | "unsaid", again: boolean) => Promise<"stopped" | undefined>;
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
    onUnavailable,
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
  // The attempts of the segment itself: one the sheet goes on to past them is begun by a Check of the
  // task solved already, and the segment has ended.
  const own = useRef(new Set(held === undefined ? [] : [held]));
  const opening = useTaskOpening();
  // The latest one, so that a new one begins nothing again.
  const unavailable = useRef(onUnavailable);
  unavailable.current = onUnavailable;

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

  /** The segment's attempt, begun or found open; `again` in place of one shown here and closed. */
  const begin = useCallback(
    async (again: boolean): Promise<SegmentAttempt> => {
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
        const begun = answer.attempt;
        if (begun === undefined || begun.attemptId === "") throw new Error("api began no attempt");
        own.current.add(begun.attemptId);
        return { attemptId: begun.attemptId, begun };
      } catch (reason) {
        const failure = parseFailure(reason);
        if (failure.kind !== "refused") throw reason;
        key.current = undefined;
        const over = overSaid(failure);
        // The words of a task given to nobody any more, which its screen says itself.
        if (over !== undefined && (await unavailable.current(over, again)) === "stopped") {
          throw new ApiError(
            { ...failure, cause: Cause.NO_CURRENT_VERSION, data: { case: undefined } },
            reason,
          );
        }
        if (failure.cause !== Cause.ALREADY_EXISTS) throw reason;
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
        own.current.add(open.attemptId);
        return { attemptId: open.attemptId };
      }
    },
    [api, holder, profileId, lessonRunId, segment, language],
  );

  const beginAgain = useCallback(() => begin(true), [begin]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a retry begins it again.
  useEffect(() => {
    if (held !== undefined) return;
    let current = true;
    setBegun({ status: "beginning" });
    void begin(false).then(
      ({ attemptId }) => {
        if (current) setBegun({ status: "open", attemptId });
      },
      (reason: unknown) => {
        if (current) setBegun({ status: "failed", failure: parseFailure(reason) });
      },
    );
    return () => {
      current = false;
    };
  }, [begin, held, retry]);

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
      lesson={{
        onBack: onLeave,
        onNext: onDone,
        begin: beginAgain,
        ahead: !own.current.has(begun.attemptId),
        pill,
        title,
        heading,
      }}
    />
  );
}
