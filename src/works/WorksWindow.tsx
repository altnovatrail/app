// The works a profile has on the server, as the mockup's `works`: a window over Settings, behind the
// PIN, for the adult who decides about them, and over a teen's menu, with none, for one who decides
// themselves. Each work says honestly where it lies — on the server and here, there alone, or on this
// device alone and why; a press on one of the server's opens its picture and the way to erase it there,
// which asks first and says what stays. The window is as large while it loads, fails or is empty.
import type { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AskDialog } from "../adults/AskDialog.tsx";
import { TileIcon } from "../adults/rows.tsx";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { type Failure, parseFailure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";

import { dateTimeFormat, sizeText } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Language } from "../i18n/language.ts";
import type { Key } from "../i18n/words.ts";
import { useOptionalPackages } from "../packages/PackagesContext.tsx";
import type { Device } from "../storage/device.ts";
import { openProfile } from "../storage/profile.ts";
import { inkOf } from "./ink.ts";
import { type Alone, type Lies, type LocalWork, readWorks, type ServerWork } from "./list.ts";

const LIES = {
  both: "works.both",
  "newer-here": "works.newer-here",
  "older-here": "works.older-here",
  "own-here": "works.own-here",
  server: "works.far",
} as const satisfies Record<Lies, Key>;

const ALONE = {
  offline: "works.why-offline",
  "too-large": "works.why-large",
  waits: "works.why-waits",
  erased: "works.why-erased",
  "next-check": "works.why-check",
} as const satisfies Record<Alone, Key>;

/** Its day and its time, "22 December, 16:20". */
function whenText(language: Language, at: number): string {
  const day = dateTimeFormat(language, { day: "numeric", month: "long" }).format(at);
  const time = dateTimeFormat(language, { hour: "numeric", minute: "2-digit" }).format(at);
  return `${day}, ${time}`;
}

/** What did not come, and the way to ask for it again. */
function Failed({ failure, onRetry }: { readonly failure: Failure; readonly onRetry: () => void }) {
  const { words } = useLanguage();
  return (
    <div className="nt-works-failed">
      <p role="alert" className="nt-error">
        {failure.kind === "offline"
          ? words.text("works.no-connection")
          : failureText(failure, words)}
      </p>
      <button type="button" className="nt-works-main" onClick={onRetry}>
        {words.text("common.retry")}
      </button>
    </div>
  );
}

/** The picture of a work, read as its row opens: a box of one size before it comes and after. */
function Picture({
  profileId,
  attemptId,
  action,
}: {
  readonly profileId: string;
  readonly attemptId: string;
  readonly action: Action;
}) {
  const { words } = useLanguage();
  const read = useCallback(
    async (api: Api) => {
      const { work } = await api.work.getWork({ profileId, attemptId, action });
      return inkOf(new Blob([new Uint8Array(work?.picture ?? [])], { type: "image/png" }));
    },
    [profileId, attemptId, action],
  );
  const picture = useRequest(read);
  const [src, setSrc] = useState<string | undefined>(undefined);
  const blob = picture.status === "done" ? picture.value : undefined;
  useEffect(() => {
    if (blob === undefined) return;
    const url = URL.createObjectURL(blob);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return (
    <div className="nt-works-picture">
      {picture.status === "failed" ? (
        <Failed failure={picture.failure} onRetry={picture.retry} />
      ) : src === undefined || blob === undefined ? (
        <Loading>
          <Sk height="100%" radius="0.75rem" />
        </Loading>
      ) : (
        <img src={src} alt={words.text("works.picture")} />
      )}
    </div>
  );
}

function RowWords({
  title,
  lang,
  when,
  where,
  tone,
}: {
  readonly title: string;
  readonly lang?: string | undefined;
  readonly when: string;
  readonly where: string;
  readonly tone: "both" | "server" | "here";
}) {
  return (
    <span className="nt-works-words">
      <span className="nt-works-name" lang={lang}>
        {title}
      </span>{" "}
      <span className="nt-works-when">{when}</span>{" "}
      <span className="nt-works-where" data-tone={tone}>
        {where}
      </span>
    </span>
  );
}

/** A work of this device alone: its module by the package this device keeps. */
function LocalRow({ work }: { readonly work: LocalWork }) {
  const { language, words } = useLanguage();
  const packages = useOptionalPackages();
  const [module, setModule] = useState<{ readonly title: string; readonly lang: string }>();
  useEffect(() => {
    let live = true;
    void packages?.views.get(work.digest, "manifest").then(
      (manifest) => {
        const view = manifest?.view;
        if (live && view !== undefined) {
          setModule({ title: view.title, lang: view.languages.explanation });
        }
      },
      // Its package is not here and does not come: the row says what it is without its name.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [packages, work.digest]);
  return (
    <li className="nt-works-item">
      <div className="nt-works-row">
        <TileIcon icon="write" tile="blue" />
        <RowWords
          title={module?.title ?? words.text("paper.module-task")}
          lang={module?.lang}
          when={whenText(language, work.at)}
          where={words.text(ALONE[work.why])}
          tone="here"
        />
      </div>
    </li>
  );
}

export function WorksWindow({
  profileId,
  name,
  action,
  device,
  onClose,
  onCount,
}: {
  readonly profileId: string;
  readonly name: string;
  /** Whose the window is: the adult's, or the learner's who decides themselves. */
  readonly action: Action.ADULT | Action.LEARNING;
  readonly device: Device;
  readonly onClose: () => void;
  /** How many works the server keeps, as the window learns it. */
  readonly onCount?: (count: number) => void;
}) {
  const api = useApi();
  const { language, words } = useLanguage();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const read = useCallback(
    (of: Api) => readWorks(of, device, profileId, action, language),
    [device, profileId, action, language],
  );
  const works = useRequest(read);
  const [open, setOpen] = useState<string | undefined>(undefined);
  const [gone, setGone] = useState<readonly string[]>([]);
  const [asking, setAsking] = useState<ServerWork | undefined>(undefined);
  const [erasing, setErasing] = useState(false);
  const [said, setSaid] = useState<string | undefined>(undefined);
  const list = useRef<HTMLElement>(null);
  const closed = useRef(onClose);
  closed.current = onClose;
  useLayoutEffect(() => {
    const opener = document.activeElement;
    const shown = dialog.current;
    if (shown === null) return;
    shown.showModal();
    // A tap outside is a press and a release both on the backdrop, as a pop-over's.
    let pressed = false;
    const beyond = (event: MouseEvent) => {
      const box = shown.getBoundingClientRect();
      return (
        event.target === shown &&
        (event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom)
      );
    };
    const press = (event: PointerEvent) => {
      pressed = beyond(event);
    };
    const outside = (event: MouseEvent) => {
      if (pressed && beyond(event)) closed.current();
      pressed = false;
    };
    shown.addEventListener("pointerdown", press);
    shown.addEventListener("click", outside);
    return () => {
      shown.removeEventListener("pointerdown", press);
      shown.removeEventListener("click", outside);
      shown.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  const value = works.status === "done" ? works.value : undefined;
  const server = value?.server.filter(({ attemptId }) => !gone.includes(attemptId));
  const count = server?.length;
  const told = useRef(onCount);
  told.current = onCount;
  useEffect(() => {
    if (count !== undefined) told.current?.(count);
  }, [count]);
  // One erased while this device holds it is on this device alone from then on.
  const local = value && [
    ...value.server
      .filter(({ attemptId, lies }) => gone.includes(attemptId) && lies !== "server")
      .map(({ attemptId, at, title }) => ({ attemptId, at, title })),
    ...value.local,
  ];

  async function erase(work: ServerWork) {
    setErasing(true);
    setSaid(undefined);
    try {
      await api.work.deleteWork({ profileId, attemptId: work.attemptId, action });
      const profile = await openProfile(device, profileId).catch(() => undefined);
      await profile?.markErased(work.attemptId).catch(() => {});
      setGone((before) => [...before, work.attemptId]);
      setOpen(undefined);
      setAsking(undefined);
      list.current?.focus();
    } catch (reason) {
      setSaid(failureText(parseFailure(reason), words));
    } finally {
      setErasing(false);
    }
  }

  const row = (work: ServerWork) => {
    const shown = open === work.attemptId;
    const tone = work.lies === "both" ? "both" : work.lies === "server" ? "server" : "here";
    return (
      <li key={work.attemptId} className="nt-works-item">
        <button
          type="button"
          className="nt-works-row"
          aria-expanded={shown}
          onClick={() => setOpen(shown ? undefined : work.attemptId)}
        >
          <TileIcon
            icon={work.drawing ? "drawing" : "write"}
            tile={work.drawing ? "purple" : "blue"}
          />
          <RowWords
            title={work.title === "" ? words.text("paper.module-task") : work.title}
            when={`${whenText(language, work.at)} · ${sizeText(language, work.size)}`}
            where={words.text(LIES[work.lies])}
            tone={tone}
          />
          <span className="nt-works-chevron">
            <Icon value="more" />
          </span>
        </button>
        {shown ? (
          <div className="nt-works-open">
            <Picture profileId={profileId} attemptId={work.attemptId} action={action} />
            <button
              type="button"
              className="nt-works-erase"
              onClick={() => {
                setSaid(undefined);
                setAsking(work);
              }}
            >
              {words.text("works.erase")}
            </button>
          </div>
        ) : null}
      </li>
    );
  };

  const empty = server?.length === 0 && local?.length === 0;
  return createPortal(
    <>
      <dialog
        ref={dialog}
        className="nt-works"
        aria-labelledby={id}
        data-asking={asking === undefined ? undefined : ""}
        onCancel={(event) => {
          event.preventDefault();
          onClose();
        }}
      >
        <div className="nt-works-head">
          <div>
            <h2 id={id}>{words.text("works.title")}</h2>
            <p>
              {server === undefined || server.length === 0
                ? name
                : words.text("works.sub", {
                    name,
                    count: server.length,
                    size: sizeText(
                      language,
                      server.reduce((sum, { size }) => sum + size, 0),
                    ),
                  })}
            </p>
          </div>
          <IconButton value="close" onClick={onClose} />
        </div>
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, and the keyboard scrolls it. */}
        <section ref={list} className="nt-works-list" aria-labelledby={id} tabIndex={0}>
          {works.status === "loading" ? (
            <Loading className="nt-works-loading">
              {["56%", "64%", "48%", "60%"].map((width) => (
                <div key={width} className="nt-works-row">
                  <Sk width="2.25rem" height="2.25rem" radius="0.5625rem" />
                  <span className="nt-works-words">
                    <Sk width={width} height="0.8125rem" radius="0.25rem" />
                    <Sk width="72%" height="0.6875rem" radius="0.25rem" />
                  </span>
                </div>
              ))}
            </Loading>
          ) : works.status === "failed" ? (
            <Failed failure={works.failure} onRetry={works.retry} />
          ) : empty ? (
            <div className="nt-works-none">
              <p>{words.text("works.none")}</p>
              <p>{words.text("works.none-line")}</p>
            </div>
          ) : (
            <>
              {server === undefined || server.length === 0 ? null : (
                <section aria-labelledby={`${id}-server`}>
                  <h3 id={`${id}-server`}>{words.text("works.server")}</h3>
                  <ul>{server.map(row)}</ul>
                  <p>{words.text("works.server-note")}</p>
                </section>
              )}
              {local === undefined || local.length === 0 ? null : (
                <section aria-labelledby={`${id}-here`}>
                  <h3 id={`${id}-here`}>{words.text("works.here")}</h3>
                  <ul>
                    {local.map((work) =>
                      "digest" in work ? (
                        <LocalRow key={work.attemptId} work={work} />
                      ) : (
                        <li key={work.attemptId} className="nt-works-item">
                          <div className="nt-works-row">
                            <TileIcon icon="write" tile="blue" />
                            <RowWords
                              title={
                                work.title === "" ? words.text("paper.module-task") : work.title
                              }
                              when={whenText(language, work.at)}
                              where={words.text("works.why-erased")}
                              tone="here"
                            />
                          </div>
                        </li>
                      ),
                    )}
                  </ul>
                  <p>{words.text("works.here-note")}</p>
                </section>
              )}
            </>
          )}
        </section>
      </dialog>
      {asking === undefined ? null : (
        <AskDialog
          title={words.text("works.ask")}
          line={words.text(asking.lies === "server" ? "works.ask-far" : "works.ask-here")}
          actions={[
            {
              label: words.text("works.erase-yes"),
              tone: "danger",
              onPress: () => void erase(asking),
            },
          ]}
          waiting={erasing ? "works.erasing" : undefined}
          said={said}
          onCancel={() => setAsking(undefined)}
        />
      )}
    </>,
    document.body,
  );
}
