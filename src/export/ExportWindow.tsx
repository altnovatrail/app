// The window of an export, as the mockup's `settings-export*`: over the screen dimmed, the bar and
// the works copied one at a time, begun again when one changed on another device; what stopped it,
// each in its words, with the way on; and the file ready, its name and size, handed to the
// browser's downloads by a press of its own, since a browser takes a download from a press alone.
// The app cannot see whether the file got there, so the window says to look. Closed, the file is
// gone from the memory, and the next export makes it anew. The code that puts it together, with the
// format's schemas, is a chunk loaded here. The window opened from a question goes back to it.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useApi } from "../api/ApiContext.tsx";
import type { Failure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { Icon } from "../app/Icon.tsx";
import { useStorage } from "../boot/Boot.tsx";
import { useTestFlight } from "../boot/UpdateApp.tsx";
import { note } from "../debug/journal.ts";
import { sizeText } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Words } from "../i18n/words.ts";
import { inShell } from "../shell/shell.ts";
import type { Copied, Ordered, Outcome } from "./build.ts";
import { exportName } from "./name.ts";

/** What is exported, by an adult: the account or a profile. */
export type Exported =
  | { readonly what: "account" }
  | { readonly what: "profile"; readonly profile: Profile };

/** The version of this build, as the release's build gives it; one made otherwise has none. */
const APP_VERSION: string = import.meta.env.VITE_APP_VERSION || "dev";
/** How long the file outlives the press that saved it: a browser may read it a moment later. */
const REVOKED_AFTER_MS = 60_000;

type Shown =
  | {
      readonly step: "build";
      readonly again: boolean;
      readonly done: number;
      readonly total: number;
    }
  | { readonly step: "stopped" | "changing" | "old" | "failed" }
  | { readonly step: "refused"; readonly failure: Failure }
  | { readonly step: "ready" | "saved"; readonly file: Blob; readonly name: string };

const BEGUN: Extract<Shown, { readonly step: "build" }> = {
  step: "build",
  again: false,
  done: 0,
  total: 0,
};

/** Saves a file by the browser, as a download. */
function save(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), REVOKED_AFTER_MS);
}

/** The title while the file is made, and the line of what it holds, by whose it is. */
function wordsOf(of: Exported, words: Words): { readonly title: string; readonly holds: string } {
  if (of.what === "account") {
    return { title: words.text("export.account"), holds: words.text("export.holds-account") };
  }
  if (of.profile.owner) {
    return { title: words.text("export.own"), holds: words.text("export.holds-own") };
  }
  const name = of.profile.pseudonym;
  return { title: words.text("export.of", { name }), holds: words.text("export.holds", { name }) };
}

export function ExportWindow({
  of,
  question = false,
  onSaved,
  onFailed,
  onClose,
  onReload = () => window.location.reload(),
  shell = inShell(),
}: {
  readonly of: Exported;
  /** Opened from a question, which it goes back to. */
  readonly question?: boolean;
  /** The window closed once the file was handed to the downloads: its name. */
  readonly onSaved: (file: string) => void;
  /** api refused a request, for the session: a failure that is its own moves it. */
  readonly onFailed: (failure: Failure) => void;
  /** The window closed with no file handed over. */
  readonly onClose: () => void;
  readonly onReload?: () => void;
  /** In the native shell, where a reload opens the same build. */
  readonly shell?: boolean;
}) {
  const api = useApi();
  const { device } = useStorage();
  const { language, words } = useLanguage();
  const testFlight = useTestFlight();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const copied = useRef<Copied>(new Map());
  const going = useRef<AbortController | undefined>(undefined);
  const [shown, setShown] = useState<Shown>(BEGUN);
  const failed = useRef(onFailed);
  failed.current = onFailed;
  // What is exported stays what the window opened on: the session may give the profile anew.
  const [ordered] = useState<Ordered>(() =>
    of.what === "account" ? of : { what: "profile", profileId: of.profile.profileId },
  );
  const [pseudonym] = useState(of.what === "account" ? undefined : of.profile.pseudonym);

  const start = useCallback(async () => {
    going.current?.abort();
    const controller = new AbortController();
    going.current = controller;
    const { signal } = controller;
    setShown({ ...BEGUN, done: copied.current.size, total: copied.current.size });
    let outcome: Outcome;
    try {
      const { buildExport } = await import("./build.ts").catch(() => ({ buildExport: undefined }));
      if (signal.aborted) return;
      outcome =
        buildExport === undefined
          ? // The chunk did not come: no network, or a deployment that no longer has it; the shell
            // carries it.
            shell
            ? { kind: "failed", why: "the chunk of the export did not load" }
            : { kind: navigator.onLine ? "old" : "stopped" }
          : await buildExport({
              api,
              device,
              ordered,
              appVersion: APP_VERSION,
              copied: copied.current,
              onProgress: (progress) => {
                if (!signal.aborted) setShown({ step: "build", ...progress });
              },
              signal,
            });
    } catch {
      return;
    }
    if (signal.aborted) return;
    if (outcome.kind === "ready") {
      copied.current.clear();
      const name = exportName(pseudonym, new Date(device.now()));
      setShown({ step: "ready", file: outcome.file, name });
      return;
    }
    if (outcome.kind === "refused") failed.current(outcome.failure);
    if (outcome.kind === "failed")
      note("error", "app", "The export could not be made", outcome.why);
    setShown(
      outcome.kind === "refused"
        ? { step: "refused", failure: outcome.failure }
        : { step: outcome.kind },
    );
  }, [api, device, ordered, pseudonym, shell]);

  useEffect(() => {
    void start();
    return () => going.current?.abort();
  }, [start]);

  const step = shown.step;
  const opener = useRef<Element | null>(null);
  useLayoutEffect(() => {
    opener.current = document.activeElement;
    const window_ = dialog.current;
    window_?.showModal();
    return () => {
      window_?.close();
      const back = opener.current;
      if (back instanceof HTMLElement && back.isConnected) back.focus();
    };
  }, []);
  // The button pressed may go with its step: the focus then goes to the first of the next.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each step has buttons of its own.
  useLayoutEffect(() => {
    if (dialog.current?.contains(document.activeElement) !== true) {
      dialog.current?.querySelector<HTMLElement>("button")?.focus();
    }
  }, [step]);

  const { title: making, holds } = wordsOf(of, words);
  const close = () => {
    if (shown.step === "saved") onSaved(shown.name);
    else onClose();
  };
  const again = { label: words.text("export.retry"), onPress: () => void start() };
  let title: string;
  let line: string;
  let main: { readonly label: string; readonly onPress: () => void } | undefined;
  let body: ReactNode = null;
  switch (shown.step) {
    case "build": {
      const { done, total } = shown;
      const share = total === 0 ? 0 : Math.round((100 * done) / total);
      title = making;
      line = words.text(shown.again ? "export.again-line" : "export.line");
      body = (
        <>
          <span
            role="progressbar"
            aria-label={making}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={share}
            className="nt-set-meter nt-export-meter"
          >
            <span className="nt-set-meter-fill" style={{ inlineSize: `${share}%` }} />
          </span>
          {/* The line keeps its place while the works are not counted yet, or where there is none. */}
          <p className="nt-export-count">
            {total === 0 ? "\u00a0" : words.text("export.count", { done, total })}
          </p>
        </>
      );
      break;
    }
    case "stopped":
      title = words.text("export.stopped");
      line = words.text("export.stopped-line");
      main = { label: words.text("export.go-on"), onPress: () => void start() };
      break;
    case "changing":
      title = words.text("export.changing");
      line = words.text("export.changing-line");
      main = again;
      break;
    case "old":
      if (shell) {
        title = words.text("boot.update");
        line = words.text(testFlight.unopened ? "boot.update-unopened" : "export.old-app-line");
        main = { label: words.text("boot.update-open"), onPress: testFlight.open };
        break;
      }
      title = words.text("export.old");
      line = words.text("export.old-line");
      main = { label: words.text("export.reload"), onPress: onReload };
      break;
    case "failed":
      title = words.text("export.failed");
      line = words.text("export.failed-line");
      main = again;
      break;
    case "refused":
      title = words.text("export.failed");
      line = failureText(shown.failure, words);
      main = again;
      break;
    case "ready":
    case "saved": {
      const { file, name } = shown;
      const ready = shown.step === "ready";
      title = words.text(ready ? "export.ready" : "export.saved");
      line = ready ? holds : words.text("export.saved-line");
      body = (
        <div className="nt-export-file">
          <span className="nt-export-tile" aria-hidden="true">
            <Icon value="export" />
          </span>
          <span className="nt-export-named">
            <span className="nt-export-name">{name}</span>
            <span className="nt-export-size">
              {words.text("export.size", { size: sizeText(language, file.size) })}
            </span>
          </span>
        </div>
      );
      main = ready
        ? {
            label: words.text("export.save"),
            onPress: () => {
              save(file, name);
              setShown({ step: "saved", file, name });
            },
          }
        : { label: words.text(question ? "export.back" : "export.done"), onPress: close };
      break;
    }
  }
  return createPortal(
    <dialog
      ref={dialog}
      className="nt-pin nt-ask"
      aria-labelledby={id}
      aria-describedby={`${id}-line`}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <h2 id={id} className="nt-pin-title">
        {title}
      </h2>
      {body}
      <p id={`${id}-line`} className="nt-pin-line nt-export-line" role="status">
        {line}
      </p>
      <div className="nt-ask-actions">
        {main === undefined ? null : (
          <button
            key={step}
            type="button"
            className="nt-ask-act"
            data-tone="main"
            onClick={main.onPress}
          >
            {main.label}
          </button>
        )}
        {shown.step === "saved" ? (
          <button
            type="button"
            className="nt-ask-act"
            data-tone="link"
            onClick={() => save(shown.file, shown.name)}
          >
            {words.text("export.save-again")}
          </button>
        ) : (
          <button type="button" className="nt-ask-plain" onClick={close}>
            {words.text("common.cancel")}
          </button>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
