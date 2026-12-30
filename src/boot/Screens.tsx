// The failure screens: static, from the build itself, in the language of the device,
// before any profile or sign-in. Each is a screen of its own, with its heading; their words
// are the dictionaries', and the line for whoever deployed the copy is English on every
// screen. A read of a learner's screen that did not answer is one of them too: no connection,
// or what it came to. The mockup draws none, so they are drawn by its rules of style: a white
// card in the window's middle, its heading at 22 bold, and what to do the primary button of its
// width.
import type { Failure } from "../api/failure.ts";
import { failureText } from "../api/words.ts";
import { HomeButton } from "../app/HomeButton.tsx";
import { Screen } from "../app/Screen.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { inShell } from "../shell/shell.ts";
import { useTestFlight } from "./UpdateApp.tsx";

/** The line for whoever deployed the copy, in English, with what is wrong. */
export function operatorLine(detail: string): string {
  return `For whoever deployed this copy: ${detail}.`;
}

/** app open in a frame of another page: nothing of the interface and no data. */
export function Framed() {
  const { words } = useLanguage();
  return <Screen title={words.text("boot.framed")} layout="failure" />;
}

/** Try again, and on a learner's screen that is not the home the way back to it. */
function Retry({ onRetry, home }: { readonly onRetry: () => void; readonly home: boolean }) {
  const { words } = useLanguage();
  return (
    <div className="nt-buttons">
      <button type="button" className="nt-main" onClick={onRetry}>
        {words.text("boot.retry")}
      </button>
      {home ? <HomeButton /> : null}
    </div>
  );
}

/** The file did not come: the network, or a hosting that answered 5xx. */
export function Offline({
  onRetry,
  home = false,
}: {
  readonly onRetry: () => void;
  readonly home?: boolean;
}) {
  const { words } = useLanguage();
  return (
    <Screen title={words.text("boot.offline")} layout="failure">
      <Retry onRetry={onRetry} home={home} />
    </Screen>
  );
}

/** The build is too old for this screen, in the native shell: its update, and Try again after it. */
function ReadOutdated({ onRetry, home }: { readonly onRetry: () => void; readonly home: boolean }) {
  const { words } = useLanguage();
  const { open, unopened } = useTestFlight();
  return (
    <Screen title={words.text("boot.update")} layout="failure">
      <p>{words.text("boot.update-line")}</p>
      <p role="status">{unopened ? words.text("boot.update-unopened") : null}</p>
      <div className="nt-buttons">
        <button type="button" className="nt-main" onClick={open}>
          {words.text("boot.update-open")}
        </button>
        <button type="button" className="nt-secondary" onClick={onRetry}>
          {words.text("boot.retry")}
        </button>
        {home ? <HomeButton /> : null}
      </div>
    </Screen>
  );
}

/**
 * A screen's read did not answer: no connection, or the words of what it came to, and Try again —
 * with the way back to Home on a screen that is not the home itself.
 */
export function ReadFailed({
  failure,
  onRetry,
  home = false,
  shell = inShell(),
}: {
  readonly failure: Failure;
  readonly onRetry: () => void;
  readonly home?: boolean;
  readonly shell?: boolean;
}) {
  const { words } = useLanguage();
  if (failure.kind === "offline") return <Offline onRetry={onRetry} home={home} />;
  if (shell && failure.kind === "stale") return <ReadOutdated onRetry={onRetry} home={home} />;
  return (
    <Screen title={failureText(failure, words)} layout="failure">
      <Retry onRetry={onRetry} home={home} />
    </Screen>
  );
}

/** The account held: the words of it, and Try again. */
export function Held({ onRetry }: { readonly onRetry: () => void }) {
  const { words } = useLanguage();
  return (
    <Screen title={words.text("account.held")} layout="failure">
      <Retry onRetry={onRetry} home={false} />
    </Screen>
  );
}

/** No file, or not the right one: a grown-up's help, and below what whoever deployed it needs. */
export function Unconfigured({ detail }: { readonly detail: string }) {
  const { words } = useLanguage();
  return (
    <Screen title={words.text("boot.unconfigured")} layout="failure">
      <p>{words.text("boot.grown-up")}</p>
      <p lang="en" data-operator="">
        {operatorLine(detail)}
      </p>
    </Screen>
  );
}

/**
 * The storage taken away while app was open: the browser erased this origin's data,
 * or the data is there but could not be read, and nothing of it was erased. In the native shell the
 * work erased has its copy, and the screen says that it comes back.
 */
export function StorageGone({
  trouble,
  shell = inShell(),
}: {
  readonly trouble: "erased" | "unreadable";
  readonly shell?: boolean;
}) {
  const { words } = useLanguage();
  return (
    <Screen
      title={words.text(trouble === "erased" ? "boot.erased" : "boot.unreadable")}
      layout="failure"
    >
      {shell && trouble === "erased" ? <p>{words.text("boot.erased-back")}</p> : null}
      <ReloadButton main />
    </Screen>
  );
}

/** Reload, the primary button of a failure screen when `main`. */
function ReloadButton({ main = false }: { readonly main?: boolean }) {
  const { words } = useLanguage();
  return (
    <button
      type="button"
      {...(main ? { className: "nt-main" } : {})}
      onClick={() => window.location.reload()}
    >
      {words.text("boot.reload")}
    </button>
  );
}

/** The offer to reload, over the screen: app never reloads by itself. */
export function ReloadOffer() {
  const { language, words } = useLanguage();
  return (
    <div role="status" lang={language} className="nt-offer">
      <p>{words.text("boot.new-version")}</p>
      <ReloadButton />
    </div>
  );
}

/**
 * Another tab holds Firebase Auth's database of the copy's previous project, which this start could
 * not erase: no sign-in starts in this tab until that tab is closed.
 */
export function OtherTab() {
  const { words } = useLanguage();
  return (
    <Screen title={words.text("signin.other-tab")} layout="failure">
      <ReloadButton main />
    </Screen>
  );
}
