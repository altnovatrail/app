// Tasks and mistakes, a page of a child in Settings, as the mockup's `settings-work`: what the child
// solved, for the grown-up behind the PIN. First the mistakes that repeat, in the words of the
// module's author, each opening a window with the whole of them and the advice; then the attempts by
// day, newest first, a page of api at a time: the skills a solved one trained — a task not solved
// names no topic, which could give the solution away, and api gives none —, or its lesson; its time
// and how it came out, or that its task was stopped and it does not count; why the engine gave it,
// which only this page says; and that grown-up mode acted on it, so that it does not count. Where the
// profile has several modules, each row names its own. In the device's language, as the section is; a
// module's words in the language they came in.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type {
  AttemptRecord,
  RepeatingTrap,
} from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import { timestampDate } from "@bufbuild/protobuf/wkt";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { type Failure, parseFailure } from "../api/failure.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { failureText } from "../api/words.ts";
import { Icon } from "../app/Icon.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { dateTimeFormat, listFormat } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { usePackages } from "../packages/PackagesContext.tsx";
import {
  daysOf,
  dayText,
  dayTitle,
  howText,
  isSolved,
  isStopped,
  type ModuleName,
  moduleOf,
  readWork,
  type WorkRead,
  whyText,
} from "./progress.ts";
import { Group } from "./rows.tsx";
import { SectionScreen } from "./SectionScreen.tsx";

/** A text with its `lang`, where that is known. */
function In({
  language,
  children,
}: {
  readonly language: string | undefined;
  readonly children: ReactNode;
}) {
  return language === undefined ? children : <span lang={language}>{children}</span>;
}

/** The module's name before the rest of a row's line, where rows of several modules stand. */
function Of({ module }: { readonly module: ModuleName | undefined }) {
  if (module === undefined) return null;
  return (
    <>
      <In language={module.language}>{module.title}</In>
      {" · "}
    </>
  );
}

/** "3 tasks · last on 2 December". */
function useTrapLine() {
  const { language, words } = useLanguage();
  return (trap: RepeatingTrap) =>
    words.text("progress.trap-line", {
      count: trap.attemptCount,
      date: dayText(
        trap.lastClosedAt === undefined ? new Date() : timestampDate(trap.lastClosedAt),
        language,
        new Date(),
      ),
    });
}

/** The window of a mistake that repeats: the module's whole description, and its advice. */
function TrapDialog({
  trap,
  language,
  onClose,
}: {
  readonly trap: RepeatingTrap;
  readonly language: string | undefined;
  readonly onClose: () => void;
}) {
  const { words } = useLanguage();
  const line = useTrapLine();
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const opener = document.activeElement;
    const shown = dialog.current;
    if (shown === null) return;
    shown.showModal();
    return () => {
      shown.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className="nt-pin nt-ask nt-trap"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id={id} className="nt-pin-title">
        {words.text("progress.trap-title")}
      </h2>
      <p className="nt-pin-line">{line(trap)}</p>
      <p className="nt-trap-text" lang={language}>
        {trap.description}
      </p>
      {trap.trapAdvice === "" ? null : (
        <>
          <h3 className="nt-trap-head">{words.text("progress.trap-helps")}</h3>
          <p className="nt-trap-text" lang={language}>
            {trap.trapAdvice}
          </p>
        </>
      )}
      <div className="nt-ask-actions">
        <button type="button" className="nt-ask-act" data-tone="main" onClick={onClose}>
          {words.text("progress.done")}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}

/** A mistake that repeats: its first words, in how many tasks and the day of the last. */
function TrapRow({
  trap,
  module,
  named,
  onOpen,
}: {
  readonly trap: RepeatingTrap;
  readonly module: ModuleName | undefined;
  readonly named: boolean;
  readonly onOpen: () => void;
}) {
  const line = useTrapLine();
  return (
    <button
      type="button"
      className="nt-set-row nt-work-row"
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      <span className="nt-set-text">
        <span className="nt-set-label nt-work-what" lang={module?.language}>
          {trap.description}
        </span>{" "}
        <span className="nt-set-sub">
          {named ? <Of module={module} /> : null}
          {line(trap)}
        </span>
      </span>
      <span className="nt-set-chevron">
        <Icon value="more" />
      </span>
    </button>
  );
}

/** An attempt: what it was on, when and how it came out, why it was given, and grown-up mode's mark. */
function AttemptRow({
  record,
  index,
  module,
  named,
}: {
  readonly record: AttemptRecord;
  /** Its place among all, by which it takes the focus once "Show earlier" brought it. */
  readonly index: number;
  readonly module: ModuleName | undefined;
  readonly named: boolean;
}) {
  const { language, words } = useLanguage();
  const solved = isSolved(record);
  let what: ReactNode;
  if (record.lesson !== "") {
    what =
      record.lessonTitle === "" ? (
        words.text("progress.lesson-untitled")
      ) : (
        <>
          {words.text("progress.lesson")} <In language={module?.language}>{record.lessonTitle}</In>
        </>
      );
  } else if (record.skillTitles.length > 0) {
    what = <In language={module?.language}>{listFormat(language).format(record.skillTitles)}</In>;
  } else {
    // Solved with no titles: api no longer reads the package it went on.
    what = words.text(solved ? "progress.task" : "progress.task-unsolved");
  }
  const at = record.begunAt === undefined ? undefined : timestampDate(record.begunAt);
  return (
    <div className="nt-set-row nt-work-row" tabIndex={-1} data-index={index}>
      <span className="nt-set-text">
        <span className="nt-set-label nt-work-what">{what}</span>{" "}
        <span className="nt-set-sub">
          {named ? <Of module={module} /> : null}
          {at === undefined ? null : (
            <>
              <time dateTime={at.toISOString()}>
                {dateTimeFormat(language, { timeStyle: "short" }).format(at)}
              </time>
              {" · "}
            </>
          )}
          <span className="nt-work-how" data-solved={solved && !isStopped(record) ? "" : undefined}>
            {howText(record, words)}
          </span>
        </span>{" "}
        <span className="nt-set-sub nt-work-why">{whyText(record, words)}</span>
        {record.grownUp ? (
          <>
            {" "}
            <span className="nt-work-grown">
              <Icon value="grown-up" />
              <span>{words.text("progress.grown-up")}</span>
            </span>
          </>
        ) : null}
      </span>
    </div>
  );
}

/** The shapes of the page while it is read: its captions, and rows as high as those to come. */
function WorkLoading() {
  const { words } = useLanguage();
  const group = (title: string, widths: readonly string[]) => (
    <Group title={title}>
      {widths.map((width) => (
        <div key={width} className="nt-set-row nt-work-row nt-work-shape">
          <span className="nt-set-text">
            <Sk width={width} height="0.875rem" radius="0.3125rem" />
            <Sk width="38%" height="0.6875rem" radius="0.3125rem" />
          </span>
        </div>
      ))}
    </Group>
  );
  return (
    <Loading className="nt-work-loading">
      {group(words.text("progress.traps"), ["88%", "80%"])}
      {group(words.text("progress.today"), ["46%", "70%", "62%"])}
    </Loading>
  );
}

/** What "Show earlier" brought, and where it stands. */
interface Earlier {
  readonly reads: readonly WorkRead[];
  readonly asking: boolean;
  readonly failure?: Failure;
  /** The place of the first attempt that came, which takes the focus. */
  readonly focus?: { readonly at: number };
}

/** The page once its first part is read. */
function Work({ profile, first }: { readonly profile: Profile; readonly first: WorkRead }) {
  const api = useApi();
  const { views } = usePackages();
  const { words } = useLanguage();
  const [earlier, setEarlier] = useState<Earlier>({ reads: [], asking: false });
  const [open, setOpen] = useState<RepeatingTrap | undefined>(undefined);
  const list = useRef<HTMLDivElement>(null);
  const { attempts, names, named } = useMemo(() => {
    const reads = [first, ...earlier.reads];
    return {
      attempts: reads.flatMap((read) => read.page.attempts),
      names: new Map(reads.flatMap((read) => [...read.names])),
      named: new Set(reads.flatMap((read) => [...read.modules])).size > 1,
    };
  }, [first, earlier.reads]);
  const next = (earlier.reads.at(-1) ?? first).page.nextPageToken;
  const { focus } = earlier;
  useEffect(() => {
    if (focus === undefined) return;
    list.current?.querySelector<HTMLElement>(`[data-index="${focus.at}"]`)?.focus();
  }, [focus]);
  const module = (fullId: string) => names.get(moduleOf(fullId) ?? "");

  const showEarlier = () => {
    if (earlier.asking) return;
    const at = attempts.length;
    setEarlier(({ reads }) => ({ reads, asking: true }));
    readWork(api, views, profile.profileId, next).then(
      (read) =>
        setEarlier(({ reads }) => ({
          reads: [...reads, read],
          asking: false,
          // A page with none leaves the focus on the last attempt: the button goes with it.
          focus: { at: read.page.attempts.length > 0 ? at : at - 1 },
        })),
      (reason: unknown) =>
        setEarlier(({ reads }) => ({ reads, asking: false, failure: parseFailure(reason) })),
    );
  };

  if (attempts.length === 0) {
    return (
      <div className="nt-set-group nt-work-none">
        <p className="nt-work-none-title">{words.text("progress.none")}</p>
        <p>{words.text("progress.none-line", { pseudonym: profile.pseudonym })}</p>
      </div>
    );
  }
  const traps = first.page.repeatingTraps;
  const days = daysOf(attempts);
  const now = new Date();
  return (
    <div ref={list}>
      <Group title={words.text("progress.traps")}>
        {traps.length === 0 ? (
          <div className="nt-set-row nt-work-row">
            <span className="nt-set-label">{words.text("progress.traps-none")}</span>
          </div>
        ) : (
          traps.map((trap) => (
            <TrapRow
              key={trap.trap}
              trap={trap}
              module={module(trap.trap)}
              named={named}
              onOpen={() => setOpen(trap)}
            />
          ))
        )}
      </Group>
      {days.map((day, i) => {
        const last = i === days.length - 1;
        return (
          <Group
            key={day.key}
            title={dayTitle(day.at, words, now)}
            note={
              last ? (
                <>
                  {earlier.failure === undefined ? null : (
                    <p role="alert" className="nt-error">
                      {failureText(earlier.failure, words)}
                    </p>
                  )}
                  <p>{words.text("progress.topic-note")}</p>
                </>
              ) : undefined
            }
          >
            {day.attempts.map(({ record, index }) => (
              <AttemptRow
                key={index}
                record={record}
                index={index}
                module={module(record.task)}
                named={named}
              />
            ))}
            {last && next !== "" ? (
              // Not disabled while the page comes: a disabled button would drop the focus.
              <button
                type="button"
                className="nt-set-row nt-set-action"
                aria-disabled={earlier.asking || undefined}
                aria-busy={earlier.asking || undefined}
                onClick={showEarlier}
              >
                {words.text(earlier.asking ? "wait.label" : "progress.earlier")}
              </button>
            ) : null}
          </Group>
        );
      })}
      {open === undefined ? null : (
        <TrapDialog
          trap={open}
          language={module(open.trap)?.language}
          onClose={() => setOpen(undefined)}
        />
      )}
    </div>
  );
}

/** `#/adults/profile/work`: the child's repeating mistakes, and the attempts by day. */
export function WorkPage({ profile }: { readonly profile: Profile }) {
  const { words } = useLanguage();
  const { views } = usePackages();
  const { profileId } = profile;
  const read = useCallback((api: Api) => readWork(api, views, profileId, ""), [views, profileId]);
  const first = useRequest(read);
  return (
    <SectionScreen title={words.text("progress.title")}>
      {first.status === "loading" ? (
        <WorkLoading />
      ) : first.status === "failed" ? (
        <div className="nt-set-group nt-work-failed">
          <ReadFailure failure={first.failure} onRetry={first.retry} />
        </div>
      ) : (
        <Work profile={profile} first={first.value} />
      )}
    </SectionScreen>
  );
}
