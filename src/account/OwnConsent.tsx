// A learner's own consent, as the mockup's `teen-consent` and `teen-consent-loading`: a profile that
// waits for it opens here in place of its home, since api refuses its learning until then. Over the
// sky, on the dark card of adding a learner: the profile's avatar, the gist of the current version
// of `teen-consent`, read as the screen opens — its shapes meanwhile —, the way to the whole text,
// that withdrawing it deletes the profile, "I agree", which sends `GiveOwnConsent` with the version
// shown under the cover, and "Not now", back to the choice of the learner. A version no longer
// current is read again and shown before the learner agrees once more; a failure the session's own
// moves it, and the rest the screen says. A teen whose parent's consent stands, asked for their own
// as the mockup's `teen-confirm`, is told so, and may withdraw it instead, in red under "Not now":
// its question, as from the profile's menu, deletes the profile.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useApi, useRequest } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import type { Failure } from "../api/failure.ts";
import { ReadFailure } from "../api/ReadFailure.tsx";
import { failureText } from "../api/words.ts";
import { Brand } from "../app/Brand.tsx";
import { described } from "../app/described.ts";
import { Screen } from "../app/Screen.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { OpeningWindow } from "../app/TaskOpening.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { readLegal, TEEN_TEXT } from "../legal/texts.ts";
import { Avatar } from "./Avatar.tsx";
import { confirmsParent, giveOwn } from "./children.ts";
import { countryNames } from "./countries.ts";
import { Stars } from "./Stars.tsx";
import { WithdrawOwn } from "./WithdrawOwn.tsx";

export interface OwnConsentProps {
  readonly learner: Profile;
  /** The consent given: the profile as api gave it, which learns now. */
  readonly onGiven: (profile: Profile) => void;
  /** A failure of the request, for the session: one that is its own moves it. */
  readonly onFailed: (failure: Failure) => void;
  /** "Not now": back to the choice of the learner. */
  readonly onNotNow: () => void;
  /** The whole text, in place of the screen. */
  readonly onWhole: () => void;
  /**
   * A parent's consent withdrawn by the teen, and api deleted the profile: it leaves the account
   * and the device. None, and the screen offers no withdrawal.
   */
  readonly onWithdrawn?: (profileId: string) => void;
}

export function OwnConsent({
  learner,
  onGiven,
  onFailed,
  onNotNow,
  onWhole,
  onWithdrawn,
}: OwnConsentProps) {
  const api = useApi();
  const { language, words } = useLanguage();
  const id = useId();
  const read = useCallback(
    async (api: Api) =>
      (await readLegal(api, language)).texts.find((text) => text.id === TEEN_TEXT),
    [language],
  );
  const texts = useRequest(read);
  const [waiting, setWaiting] = useState(false);
  const [said, setSaid] = useState<string | undefined>(undefined);
  const busy = useRef(false);
  const [asking, setAsking] = useState(false);
  const name = learner.pseudonym;
  const before = confirmsParent(learner) && onWithdrawn !== undefined;
  const countries = useMemo(() => countryNames(language), [language]);
  const country = countries.find(({ code }) => code === learner.country)?.name ?? learner.country;
  const agree = async (event: FormEvent) => {
    event.preventDefault();
    if (texts.status !== "done" || texts.value === undefined || busy.current) return;
    busy.current = true;
    setSaid(undefined);
    setWaiting(true);
    const result = await giveOwn(api, learner.profileId, texts.value);
    busy.current = false;
    setWaiting(false);
    if (result.kind === "given") {
      onGiven(result.profile);
    } else if (result.kind === "text-not-current") {
      texts.retry();
      setSaid(words.text("add.text-changed"));
    } else {
      setSaid(failureText(result.failure, words));
      onFailed(result.failure);
    }
  };
  let gist: ReactNode;
  if (texts.status === "failed") {
    gist = <ReadFailure failure={texts.failure} onRetry={texts.retry} />;
  } else if (texts.status === "loading") {
    gist = (
      <Loading className="nt-gist">
        <Sk width="4rem" height="0.6875rem" radius="0.25rem" />
        <Sk height="0.875rem" radius="0.25rem" />
        <Sk height="0.875rem" radius="0.25rem" />
        <Sk height="0.875rem" radius="0.25rem" />
        <Sk width="60%" height="0.875rem" radius="0.25rem" />
      </Loading>
    );
  } else if (texts.value !== undefined) {
    gist = (
      <>
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a frame that scrolls takes the keys that scroll it. */}
        <section className="nt-gist" aria-label={words.text("own.gist")} tabIndex={0}>
          <p className="nt-gist-caption">{words.text("add.gist-caption")}</p>
          <p lang={texts.value.summaryLanguage === "" ? "en" : texts.value.summaryLanguage}>
            {texts.value.summary}
          </p>
        </section>
        <button type="button" className="nt-link nt-gist-whole" onClick={onWhole}>
          {words.text("add.read-whole")}
        </button>
      </>
    );
  } else {
    gist = <p className="nt-hint">{words.text("legal.none")}</p>;
  }
  return (
    <Screen
      title={words.text("own.title")}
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
        <span className="nt-own-avatar">
          <Avatar code={learner.avatar} size="profile" />
        </span>
      }
    >
      <p className="nt-lead">
        {before
          ? words.text("own.confirm-lede", { name, country })
          : words.text("own.lede", { name })}
      </p>
      <form className="nt-own-consent" noValidate onSubmit={(event) => void agree(event)}>
        {gist}
        <p className="nt-hint">{words.text("own.withdraw-hint")}</p>
        {said === undefined ? null : (
          <p id={`${id}-said`} role="alert" className="nt-error">
            {said}
          </p>
        )}
        <button
          type="submit"
          className="nt-main"
          aria-disabled={texts.status !== "done" || texts.value === undefined}
          aria-describedby={described(said !== undefined && `${id}-said`)}
        >
          {words.text("own.agree")}
        </button>
        <button type="button" className="nt-link nt-own-later" onClick={onNotNow}>
          {words.text("own.not-now")}
        </button>
        {before ? (
          <button type="button" className="nt-link nt-own-withdraw" onClick={() => setAsking(true)}>
            {words.text("own.withdraw")}
          </button>
        ) : null}
      </form>
      {asking && onWithdrawn !== undefined ? (
        <WithdrawOwn
          learner={learner}
          onWithdrawn={onWithdrawn}
          onFailed={onFailed}
          onClose={() => setAsking(false)}
        />
      ) : null}
      {waiting ? <OpeningWindow words="own.giving" /> : null}
    </Screen>
  );
}
