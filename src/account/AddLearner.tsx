// "Add a learner", as the mockup's `add-*` states: on the sky of "Who is learning?", the dark card
// of the owner's profile, its bar — Back, the step, Close — and one step at a time. At the first
// child the grown-ups' PIN is set first, four digits and the same four again (`SetPin`). Then the
// made-up name, an avatar of the set and the language of the profile's screens; the age in years
// and the country, the owner's at first; and the owner's mark under the gist of `parent-consent`,
// every child's last step, since only api works out whose consent it is: "Create the profile"
// sends `RequestChildConsent` and `CreateChildProfile` right after it, behind the cover. A learner
// from the age of digital consent of their country gets a profile that waits for their own
// consent, which the last screen says. While no version of the text that takes the mark is in
// force, no mark is offered: a teen's profile is made all the same, and a younger child's is
// refused with why. The steps are held by the gate while the whole text stands in their place,
// and the press of Create keeps its key while its data stay the same, so that a press again
// repeats it; Close takes back a consent left with no profile, and the first step past the PIN
// takes back those another flow left.
import type { Account } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type { LegalText } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import {
  type FormEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import type { Failure } from "../api/failure.ts";
import { idempotencyKey } from "../api/keys.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { failureText } from "../api/words.ts";
import { Brand } from "../app/Brand.tsx";
import { described } from "../app/described.ts";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { PopOver } from "../app/PopOver.tsx";
import { Screen } from "../app/Screen.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { OpeningWindow, type WaitWords } from "../app/TaskOpening.tsx";
import { Tick } from "../app/Tick.tsx";
import { NAMES } from "../i18n/LanguageButtons.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { LANGUAGES, type Language } from "../i18n/language.ts";
import { PARENT_TEXT, readLegal } from "../legal/texts.ts";
import { Avatar } from "./Avatar.tsx";
import { AvatarChoice } from "./AvatarChoice.tsx";
import {
  type ChildDraft,
  makeChild,
  markOffered,
  PIN_LENGTH,
  setPin,
  takeBack,
  waitsForOwn,
} from "./children.ts";
import { countryNames } from "./countries.ts";
import { keyOfPad, PinPad } from "./PinPad.tsx";
import { Stars } from "./Stars.tsx";
import { pseudonymOf } from "./session.ts";

/** The steps: the PIN and the PIN again, the name, the age, the mark, and a teen's answer. */
export type AddStep = "pin" | "pin-again" | "name" | "age" | "consent" | "teen";

/** The ages the owner chooses from, in years. */
const AGES = Array.from({ length: 15 }, (_, i) => i + 3);

/** A flow of adding a learner, as the gate holds it while the whole text stands in its place. */
export interface AddFlow {
  readonly step: AddStep;
  readonly draft: ChildDraft;
  readonly mark: boolean;
  /** The key of the last press of Create, and the consent's data it was pressed with. */
  readonly key?: { readonly id: string; readonly of: string };
  /** The consent recorded while its profile is not made yet. */
  readonly consentId?: string;
  /** The teen whose profile was made: their pseudonym, avatar and country. */
  readonly teen?: Pick<ChildDraft, "pseudonym" | "avatar" | "country">;
  /** The ID of the profile made, for where the steps end. */
  readonly made?: string;
  /** Whether the consents with no profile that another flow left were taken back. */
  readonly swept: boolean;
  /** api did not take the country chosen: the step of the age says so until another is chosen. */
  readonly refused?: boolean;
}

/** A new flow: its first step the PIN while the account has none. */
export function newFlow(pinSet: boolean, country: string, language: Language): AddFlow {
  return {
    step: pinSet ? "name" : "pin",
    draft: { pseudonym: "", avatar: undefined, language, age: undefined, country },
    mark: false,
    swept: false,
  };
}

/** The step of three in the bar, for the steps that have one. */
const NUMBER: Partial<Record<AddStep, number>> = { name: 1, age: 2, consent: 3 };

/** Where Back goes from the steps that have it. */
const BACK: Partial<Record<AddStep, AddStep>> = { "pin-again": "pin", age: "name", consent: "age" };

export interface AddLearnerProps {
  /** The flow as the gate holds it: none at the first open. */
  readonly held: RefObject<AddFlow | undefined>;
  readonly account: Account;
  /** The owner's country, the child's at first. */
  readonly country: string;
  /** The PIN set by this flow. */
  readonly onPinSet: () => void;
  /** The PIN was set already, on another device: the flow ends, and the PIN is asked instead. */
  readonly onPinElsewhere: () => void;
  /** The account to be read again: a child made, or a consent taken back. */
  readonly onChanged: () => Promise<void>;
  /** Back where the steps began: with the ID of the profile they made, if they made one. */
  readonly onClose: (made?: string) => void;
  /** The whole text of a parent's consent, in place of the steps. */
  readonly onWhole: () => void;
}

export function AddLearner({
  held,
  account,
  country,
  onPinSet,
  onPinElsewhere,
  onChanged,
  onClose,
  onWhole,
}: AddLearnerProps) {
  const api = useApi();
  const { language, words } = useLanguage();
  const [flow, setFlow] = useState<AddFlow>(
    () => held.current ?? newFlow(account.pinSet, country, language),
  );
  useEffect(() => {
    held.current = flow;
  }, [held, flow]);
  const [wait, setWait] = useState<WaitWords | undefined>(undefined);
  const update = (change: Partial<AddFlow>) => setFlow((now) => ({ ...now, ...change }));
  const draft = (change: Partial<ChildDraft>) =>
    setFlow((now) => ({ ...now, draft: { ...now.draft, ...change } }));
  const go = (step: AddStep) => update({ step });

  // Past the PIN, the consents with no profile that a closed tab left are taken back, once.
  const leftovers = account.childConsents.map((consent) => consent.consentId);
  const sweep = flow.step === "name" && !flow.swept;
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, as the step past the PIN shows.
  useEffect(() => {
    if (!sweep) return;
    update({ swept: true });
    if (leftovers.length > 0) void takeBack(api, leftovers).then(onChanged);
  }, [sweep]);

  const close = () => {
    const left = flow.consentId;
    held.current = undefined;
    if (left !== undefined) void takeBack(api, [left]).then(onChanged);
    onClose(flow.made);
  };

  const number = NUMBER[flow.step];
  const backTo = BACK[flow.step];
  const pinStep = flow.step === "pin" || flow.step === "pin-again";
  const bar = (
    <div className="nt-add-bar">
      {backTo === undefined ? (
        <span />
      ) : (
        <button type="button" className="nt-link nt-back" onClick={() => go(backTo)}>
          <Icon value="back" />
          {words.text("icon.back")}
        </button>
      )}
      <span className="nt-add-step">
        {pinStep
          ? words.text("add.before-first")
          : number === undefined
            ? words.text("choose.add")
            : words.text("add.step", { step: String(number) })}
      </span>
      <IconButton value="close" onClick={close} />
    </div>
  );
  const teen = flow.teen;
  const title =
    flow.step === "pin"
      ? words.text("pin.set")
      : flow.step === "pin-again"
        ? words.text("pin.again")
        : flow.step === "name"
          ? words.text("add.title")
          : flow.step === "age"
            ? words.text("add.age-title")
            : flow.step === "consent"
              ? words.text("add.consent-title")
              : words.text("add.teen-title", { name: teen?.pseudonym ?? "" });

  let body: ReactNode;
  switch (flow.step) {
    case "pin":
    case "pin-again":
      body = (
        <PinSteps
          line={words.text("pin.set-line")}
          again={flow.step === "pin-again"}
          onFirst={() => go("pin-again")}
          onDiffer={() => go("pin")}
          onSet={async (pin) => {
            setWait("pin.setting");
            const result = await setPin(api, pin, idempotencyKey());
            setWait(undefined);
            if (result.kind === "right") {
              onPinSet();
              go("name");
              return undefined;
            }
            if (result.kind === "set-already") {
              held.current = undefined;
              onPinElsewhere();
              return undefined;
            }
            go("pin");
            return result.kind === "failed" ? result.failure : undefined;
          }}
        />
      );
      break;
    case "name":
      body = <NameStep draft={flow.draft} onDraft={draft} onNext={() => go("age")} />;
      break;
    case "age":
      body = (
        <AgeStep
          draft={flow.draft}
          refused={flow.refused === true}
          onDraft={(change) => {
            draft(change);
            if (change.country !== undefined) update({ refused: false });
          }}
          onNext={() => go("consent")}
        />
      );
      break;
    case "consent":
      body = (
        <ConsentStep
          name={flow.draft.pseudonym}
          mark={flow.mark}
          onMark={(mark) => update({ mark })}
          onWhole={onWhole}
          onCreate={async (text, marked) => {
            const age = flow.draft.age;
            if (age === undefined) return { kind: "age" };
            const asked = { age, country: flow.draft.country, text, marked };
            const of = JSON.stringify([age, asked.country, marked, text?.version]);
            const same = flow.key?.of === of;
            const key = same && flow.key !== undefined ? flow.key.id : idempotencyKey();
            setWait("add.creating");
            // A consent of other data than this press's is not this child's: taken back first.
            if (!same && flow.consentId !== undefined) {
              await takeBack(api, [flow.consentId]);
              setFlow((now) => ({ ...now, consentId: undefined }));
            }
            let consentId: string | undefined = same ? flow.consentId : undefined;
            const result = await makeChild(api, flow.draft, asked, key, (id) => {
              consentId = id;
            });
            const kept = { key: { id: key, of } };
            if (result.kind === "made") {
              await onChanged();
              setWait(undefined);
              const made = result.profile;
              if (made !== undefined && waitsForOwn(made)) {
                const { pseudonym, avatar } = flow.draft;
                setFlow((now) => ({
                  ...now,
                  ...kept,
                  consentId: undefined,
                  step: "teen",
                  teen: { pseudonym, avatar, country: made.country },
                  made: made.profileId,
                }));
              } else {
                held.current = undefined;
                onClose(made?.profileId);
              }
              return { kind: "done" };
            }
            if (result.kind === "too-many") {
              // The count on "Who is learning?" says why.
              await onChanged();
              setWait(undefined);
              held.current = undefined;
              onClose();
              return { kind: "done" };
            }
            setWait(undefined);
            setFlow((now) => ({
              ...now,
              ...kept,
              ...(consentId === undefined ? {} : { consentId }),
              ...(result.kind === "text-not-current" ? { mark: false } : {}),
              ...(result.kind === "country-not-accepted" ? { step: "age", refused: true } : {}),
            }));
            return result.kind === "country-not-accepted"
              ? { kind: "done" }
              : result.kind === "failed"
                ? { kind: "failed", failure: result.failure }
                : { kind: result.kind };
          }}
        />
      );
      break;
    case "teen":
      body = (
        <TeenStep
          name={teen?.pseudonym ?? ""}
          country={teen?.country ?? ""}
          onDone={() => {
            held.current = undefined;
            onClose(flow.made);
          }}
        />
      );
      break;
  }

  return (
    <Screen
      title={title}
      layout="profiles"
      before={
        <>
          <Stars />
          <div className="nt-profiles-top">
            <Brand className="nt-brand" />
          </div>
        </>
      }
      lead={
        <>
          {bar}
          {pinStep ? (
            <span className="nt-add-lock" aria-hidden="true">
              <Icon value="pin-lock" />
            </span>
          ) : null}
          {flow.step === "teen" ? <Avatar code={teen?.avatar} size="profile" /> : null}
        </>
      }
    >
      {body}
      {wait === undefined ? null : <OpeningWindow words={wait} />}
    </Screen>
  );
}

/**
 * A PIN set, at the first child or past a forgotten one: four digits, then the same four again; two
 * that differ go back to the first with why. The digits come by the keyboard too.
 */
export function PinSteps({
  line,
  again,
  onFirst,
  onDiffer,
  onSet,
}: {
  /** What the PIN opens, above the dots. */
  readonly line: string;
  readonly again: boolean;
  readonly onFirst: () => void;
  readonly onDiffer: () => void;
  /** The PIN to set: what failed, if anything did. */
  readonly onSet: (pin: string) => Promise<Failure | undefined>;
}) {
  const { words } = useLanguage();
  const [typed, setTyped] = useState("");
  const [said, setSaid] = useState<string | undefined>(undefined);
  const first = useRef("");
  const entered = useRef("");
  const busy = useRef(false);
  const set = (next: string) => {
    entered.current = next;
    setTyped(next);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: a step's digits start afresh.
  useEffect(() => set(""), [again]);
  const full = async (pin: string) => {
    if (!again) {
      first.current = pin;
      onFirst();
      return;
    }
    if (pin !== first.current) {
      first.current = "";
      setSaid(words.text("pin.differ"));
      onDiffer();
      return;
    }
    busy.current = true;
    const failure = await onSet(pin);
    busy.current = false;
    first.current = "";
    set("");
    if (failure !== undefined) setSaid(failureText(failure, words));
  };
  const digit = (value: string) => {
    if (busy.current || entered.current.length >= PIN_LENGTH) return;
    const next = entered.current + value;
    set(next);
    setSaid(undefined);
    if (next.length === PIN_LENGTH) void full(next);
  };
  const back = () => {
    if (!busy.current) set(entered.current.slice(0, -1));
  };
  const keys = useRef({ digit, back });
  keys.current = { digit, back };
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      const key = keyOfPad(event.key);
      if (key === undefined) return;
      event.preventDefault();
      if (key === "delete") keys.current.back();
      else keys.current.digit(key);
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);
  return (
    <div className="nt-add-pin">
      <p className="nt-lead">{line}</p>
      <PinPad
        entered={typed.length}
        between={
          <p className="nt-add-said" role="status">
            {said}
          </p>
        }
        onDigit={digit}
        onDelete={back}
      />
    </div>
  );
}

/** Step 1: an avatar of the set, the made-up name and the language of the profile's screens. */
function NameStep({
  draft,
  onDraft,
  onNext,
}: {
  readonly draft: ChildDraft;
  readonly onDraft: (change: Partial<ChildDraft>) => void;
  readonly onNext: () => void;
}) {
  const { words } = useLanguage();
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const name = pseudonymOf(draft.pseudonym);
    setError(name === undefined);
    if (name === undefined) {
      field.current?.focus();
      return;
    }
    onDraft({ pseudonym: name });
    onNext();
  };
  const language = draft.language as Language;
  return (
    <>
      <AvatarChoice code={draft.avatar} onChoose={(avatar) => onDraft({ avatar })} />
      <form noValidate onSubmit={submit}>
        <div className="nt-rows">
          <div className="nt-row">
            <label htmlFor={`${id}-name`}>{words.text("profile.pseudonym")}</label>
            <input
              ref={field}
              id={`${id}-name`}
              type="text"
              autoComplete="off"
              maxLength={30}
              value={draft.pseudonym}
              aria-invalid={error}
              aria-describedby={described(`${id}-hint`, error && `${id}-error`)}
              onChange={(event) => {
                onDraft({ pseudonym: event.target.value });
                setError(false);
              }}
            />
          </div>
          <PopOver
            label={words.text("add.language")}
            className="nt-row"
            caption={
              <>
                <span className="nt-row-name">{words.text("add.language")}</span>{" "}
                <span className="nt-row-value" lang={language}>
                  {NAMES[language] ?? draft.language}
                </span>
                <Icon value="more" />
              </>
            }
          >
            {(close) => (
              <ul className="nt-choice-list nt-lang-list">
                {LANGUAGES.map((each) => (
                  <li key={each}>
                    <button
                      type="button"
                      lang={each}
                      aria-pressed={each === draft.language}
                      onClick={() => {
                        onDraft({ language: each });
                        close();
                      }}
                    >
                      {NAMES[each]}
                      {each === draft.language ? <Icon value="ticked" /> : null}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </PopOver>
        </div>
        {error ? (
          <p id={`${id}-error`} className="nt-error">
            {words.text("profile.pseudonym-length")}
          </p>
        ) : null}
        <p id={`${id}-hint`} className="nt-hint">
          {words.text("add.name-hint")}
        </p>
        <button type="submit" className="nt-main" aria-disabled={draft.pseudonym.trim() === ""}>
          {words.text("profile.create")}
        </button>
      </form>
    </>
  );
}

/** Step 2: the age in years and the country, the owner's at first. */
export function AgeStep({
  draft,
  onDraft,
  onNext,
  refused,
}: {
  readonly draft: ChildDraft;
  readonly onDraft: (change: Partial<ChildDraft>) => void;
  readonly onNext: () => void;
  readonly refused: boolean;
}) {
  const { language, words } = useLanguage();
  const id = useId();
  const ageButton = useRef<HTMLButtonElement>(null);
  const countries = useMemo(() => countryNames(language), [language]);
  const [error, setError] = useState(false);
  const countryName = countries.find(({ code }) => code === draft.country)?.name;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(draft.age === undefined);
    if (draft.age === undefined) {
      ageButton.current?.focus();
      return;
    }
    onNext();
  };
  return (
    <>
      <p className="nt-lead">{words.text("add.age-lede", { name: draft.pseudonym })}</p>
      <form noValidate onSubmit={submit}>
        <div className="nt-rows">
          <PopOver
            label={words.text("add.ages")}
            className="nt-row"
            buttonRef={ageButton}
            describedBy={described(error && `${id}-age-error`)}
            caption={
              <>
                <span className="nt-row-name">{words.text("add.age")}</span>{" "}
                <span className={draft.age === undefined ? "nt-row-choose" : "nt-row-value"}>
                  {draft.age === undefined
                    ? words.text("add.age-choose")
                    : words.text("add.age-years", { count: draft.age })}
                </span>
                <Icon value="more" />
              </>
            }
          >
            {(close) => (
              <>
                <ul className="nt-ages">
                  {AGES.map((age) => (
                    <li key={age}>
                      <button
                        type="button"
                        aria-pressed={age === draft.age}
                        onClick={() => {
                          onDraft({ age });
                          setError(false);
                          close();
                        }}
                      >
                        {age}
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="nt-ages-note">{words.text("add.ages-note")}</p>
              </>
            )}
          </PopOver>
          <PopOver
            label={words.text("profile.country")}
            className="nt-row"
            describedBy={described(refused && `${id}-country-error`)}
            caption={
              <>
                <span className="nt-row-name">{words.text("profile.country")}</span>{" "}
                <span className={countryName === undefined ? "nt-row-choose" : "nt-row-value"}>
                  {countryName ?? words.text("profile.country-choose")}
                </span>
                <Icon value="more" />
              </>
            }
          >
            {(close) => (
              <ul className="nt-choice-list">
                {countries.map(({ code, name }) => (
                  <li key={code}>
                    <button
                      type="button"
                      aria-pressed={code === draft.country}
                      onClick={() => {
                        onDraft({ country: code });
                        close();
                      }}
                    >
                      {name}
                      {code === draft.country ? <Icon value="ticked" /> : null}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </PopOver>
        </div>
        {error ? (
          <p id={`${id}-age-error`} className="nt-error">
            {words.text("add.age-needed")}
          </p>
        ) : null}
        {refused ? (
          <p id={`${id}-country-error`} className="nt-error">
            {words.text("profile.country-not-accepted")}
          </p>
        ) : null}
        <p className="nt-hint">{words.text("add.age-hint")}</p>
        <button type="submit" className="nt-main" aria-disabled={draft.age === undefined}>
          {words.text("profile.create")}
        </button>
      </form>
    </>
  );
}

/** What the step of the mark says under it: the mark missing, a refusal, or a failure. */
type Said =
  | { readonly kind: "mark" | "needs-mark" | "text-not-current" }
  | { readonly kind: "failed"; readonly failure: Failure };

/** What came of a press of Create, as the step shows it. */
export type Created =
  | { readonly kind: "done" | "age" | "needs-mark" | "text-not-current" }
  | { readonly kind: "failed"; readonly failure: Failure };

/**
 * Step 3: the gist of the current version of `parent-consent`, read as the step opens — its shapes
 * meanwhile —, the way to the whole text, the owner's mark and Create. With no version that takes
 * the mark in force, the line why in its place, and Create open: a teen's own consent needs none.
 */
export function ConsentStep({
  name,
  mark,
  create: createWords = "add.create",
  onMark,
  onWhole,
  onCreate,
}: {
  /** The learner's pseudonym, which the mark names. */
  readonly name: string;
  readonly mark: boolean;
  /** The words of the step's button: Create the profile, or Give the age. */
  readonly create?: "add.create" | "age.give";
  readonly onMark: (mark: boolean) => void;
  readonly onWhole: () => void;
  readonly onCreate: (
    text: Pick<LegalText, "id" | "version"> | undefined,
    marked: boolean,
  ) => Promise<Created>;
}) {
  const { language, words } = useLanguage();
  const id = useId();
  const markField = useRef<HTMLInputElement>(null);
  const read = useCallback(
    async (api: Api) =>
      (await readLegal(api, language)).texts.find((text) => text.id === PARENT_TEXT),
    [language],
  );
  const texts = useRequest(read);
  const [said, setSaid] = useState<Said | undefined>(undefined);
  if (texts.status === "failed") {
    return (
      <>
        <p className="nt-lead">{words.text("add.consent-lede")}</p>
        <ReadFailure failure={texts.failure} onRetry={texts.retry} />
      </>
    );
  }
  const text = texts.status === "done" ? texts.value : undefined;
  const offered = texts.status === "done" && markOffered(text);
  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (texts.status !== "done") return;
    if (offered && !mark) {
      setSaid({ kind: "mark" });
      markField.current?.focus();
      return;
    }
    setSaid(undefined);
    const result = await onCreate(text, offered);
    if (result.kind === "text-not-current") {
      texts.retry();
      setSaid({ kind: "text-not-current" });
    } else if (result.kind === "needs-mark") {
      setSaid({ kind: "needs-mark" });
    } else if (result.kind === "failed") {
      setSaid({ kind: "failed", failure: result.failure });
    }
  };
  const saidText =
    said === undefined
      ? undefined
      : said.kind === "mark"
        ? words.text("add.mark-needed")
        : said.kind === "needs-mark"
          ? words.text(createWords === "age.give" ? "age.needs-mark" : "add.needs-mark", { name })
          : said.kind === "failed"
            ? failureText(said.failure, words)
            : words.text("add.text-changed");
  return (
    <>
      <p className="nt-lead">{words.text("add.consent-lede")}</p>
      <form noValidate onSubmit={(event) => void create(event)}>
        {texts.status === "loading" ? (
          <Loading className="nt-gist">
            <Sk width="4rem" height="0.6875rem" radius="0.25rem" />
            <Sk height="0.875rem" radius="0.25rem" />
            <Sk height="0.875rem" radius="0.25rem" />
            <Sk height="0.875rem" radius="0.25rem" />
            <Sk width="60%" height="0.875rem" radius="0.25rem" />
          </Loading>
        ) : offered && text !== undefined ? (
          <>
            {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a frame that scrolls takes the keys that scroll it. */}
            <section className="nt-gist" aria-label={words.text("add.gist")} tabIndex={0}>
              <p className="nt-gist-caption">{words.text("add.gist-caption")}</p>
              <p lang={text.summaryLanguage === "" ? "en" : text.summaryLanguage}>{text.summary}</p>
            </section>
            <button type="button" className="nt-link nt-gist-whole" onClick={onWhole}>
              {words.text("add.read-whole")}
            </button>
            <div className="nt-check nt-add-mark">
              <Tick>
                <input
                  ref={markField}
                  id={`${id}-mark`}
                  type="checkbox"
                  checked={mark}
                  aria-describedby={described(saidText !== undefined && `${id}-said`)}
                  onChange={(event) => {
                    onMark(event.target.checked);
                    setSaid(undefined);
                  }}
                />
              </Tick>
              <label htmlFor={`${id}-mark`}>{words.text("add.mark", { name })}</label>
            </div>
            <p className="nt-hint">{words.text("add.teen-instead")}</p>
          </>
        ) : (
          <p className="nt-hint nt-add-no-mark">{words.text("add.no-mark")}</p>
        )}
        {saidText === undefined ? null : (
          <p id={`${id}-said`} role="alert" className="nt-error">
            {saidText}
          </p>
        )}
        <button
          type="submit"
          className="nt-main"
          aria-disabled={texts.status !== "done" || (offered && !mark)}
        >
          {words.text(createWords)}
        </button>
      </form>
    </>
  );
}

/** A teen's answer: the profile is made, or its age given again, and waits for their own consent. */
export function TeenStep({
  name,
  country,
  again = false,
  onDone,
}: {
  readonly name: string;
  readonly country: string;
  /** The age given again: the profile was there before, and the teen agrees before the next task. */
  readonly again?: boolean;
  readonly onDone: () => void;
}) {
  const { language, words } = useLanguage();
  const countries = useMemo(() => countryNames(language), [language]);
  const where = countries.find(({ code }) => code === country)?.name ?? country;
  return (
    <>
      <p className="nt-lead">
        {words.text(again ? "age.teen-line" : "add.teen-line", { name, country: where })}
      </p>
      <button type="button" className="nt-main" onClick={onDone}>
        {words.text("add.done")}
      </button>
    </>
  );
}
