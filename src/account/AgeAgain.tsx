// The age and the country of a child's profile given again, as the mockup's `who-age` and
// `who-age-consent`: once a year, when the country raised its age of digital consent, or when a
// new category waits for a parent's consent. On the sky, the dark card of adding a learner, its bar
// — the step of two, no Back at the first, Close — and the steps of adding from the age: the age in
// years, none at first since none is kept, and the profile's country; then the owner's mark under
// the gist of `parent-consent`. "Give the age" sends `RestateAge` behind the cover with the key of
// the press, kept while its data stay the same, so that a press again repeats it. api works out the
// category: a teen now waits for their own consent, which the last screen says; a younger child's
// profile, while no text in force takes the mark, waits on for a parent's consent, which the step
// says, and the choice shows it after the close. The steps are held by the gate while the whole text stands in their place.
import { ConsentNeed, type Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { type ReactNode, type RefObject, useEffect, useState } from "react";
import { useApi } from "../api/ApiContext.tsx";
import type { Failure } from "../api/failure.ts";
import { idempotencyKey } from "../api/keys.ts";
import { Brand } from "../app/Brand.tsx";
import { Icon } from "../app/Icon.tsx";
import { IconButton } from "../app/IconButton.tsx";
import { Screen } from "../app/Screen.tsx";
import { OpeningWindow } from "../app/TaskOpening.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { AgeStep, ConsentStep, type Created, TeenStep } from "./AddLearner.tsx";
import { Avatar } from "./Avatar.tsx";
import { type ChildDraft, restateAge, waitsForOwn } from "./children.ts";
import { Stars } from "./Stars.tsx";

/** The flow of the age given again, as the gate holds it while the whole text stands in its place. */
export interface AgeFlow {
  /** The profile whose age is given again. */
  readonly profileId: string;
  readonly step: "age" | "consent" | "teen";
  readonly draft: ChildDraft;
  readonly mark: boolean;
  /** The key of the last press of Give the age, and the data it was pressed with. */
  readonly key?: { readonly id: string; readonly of: string };
  /** api did not take the country chosen: the step of the age says so until another is chosen. */
  readonly refused?: boolean;
  /**
   * api's answer to an age given with no mark, while no text in force takes one: the profile waits
   * on for a parent's consent, the step says why, and the session takes the answer at the close.
   */
  readonly pending?: Profile;
}

/** A new flow of a profile: its age none, its country the profile's. */
export function ageFlow(profile: Profile): AgeFlow {
  return {
    profileId: profile.profileId,
    step: "age",
    draft: {
      pseudonym: profile.pseudonym,
      avatar: profile.avatar === "" ? undefined : profile.avatar,
      language: profile.interfaceLanguage ?? "en",
      age: undefined,
      country: profile.country,
    },
    mark: false,
  };
}

export interface AgeAgainProps {
  /** The flow as the gate holds it: none at the first open. */
  readonly held: RefObject<AgeFlow | undefined>;
  readonly profile: Profile;
  /** api gave the profile of its new category. */
  readonly onRestated: (profile: Profile) => void;
  /** A failure of the request, for the session: one that is its own moves it. */
  readonly onFailed: (failure: Failure) => void;
  /** Back where the steps began. */
  readonly onClose: () => void;
  /** The whole text of a parent's consent, in place of the steps. */
  readonly onWhole: () => void;
}

export function AgeAgain({ held, profile, onRestated, onFailed, onClose, onWhole }: AgeAgainProps) {
  const api = useApi();
  const { words } = useLanguage();
  const [flow, setFlow] = useState<AgeFlow>(() =>
    held.current?.profileId === profile.profileId ? held.current : ageFlow(profile),
  );
  useEffect(() => {
    held.current = flow;
  }, [held, flow]);
  const [waiting, setWaiting] = useState(false);
  const update = (change: Partial<AgeFlow>) => setFlow((now) => ({ ...now, ...change }));
  const name = flow.draft.pseudonym;
  const close = () => {
    held.current = undefined;
    if (flow.pending !== undefined) onRestated(flow.pending);
    onClose();
  };
  const give = async (
    text: Parameters<typeof restateAge>[2]["text"],
    marked: boolean,
  ): Promise<Created> => {
    const age = flow.draft.age;
    if (age === undefined) return { kind: "age" };
    const asked = { age, country: flow.draft.country, text, marked };
    const of = JSON.stringify([age, asked.country, marked, text?.version]);
    const key = flow.key?.of === of ? flow.key.id : idempotencyKey();
    setWaiting(true);
    const result = await restateAge(api, flow.profileId, asked, key);
    setWaiting(false);
    const kept = { key: { id: key, of } };
    if (result.kind === "restated") {
      if (!marked && result.profile.consent?.need === ConsentNeed.PARENT) {
        update({ ...kept, pending: result.profile });
        return { kind: "needs-mark" };
      }
      onRestated(result.profile);
      if (waitsForOwn(result.profile)) {
        update({
          ...kept,
          step: "teen",
          draft: { ...flow.draft, country: result.profile.country },
        });
      } else {
        close();
      }
      return { kind: "done" };
    }
    if (result.kind === "country-not-accepted") {
      update({ ...kept, step: "age", refused: true });
      return { kind: "done" };
    }
    if (result.kind === "text-not-current") {
      update({ ...kept, mark: false });
      return { kind: "text-not-current" };
    }
    update(kept);
    onFailed(result.failure);
    return { kind: "failed", failure: result.failure };
  };

  let body: ReactNode;
  switch (flow.step) {
    case "age":
      body = (
        <AgeStep
          draft={flow.draft}
          refused={flow.refused === true}
          onDraft={(change) =>
            setFlow((now) => ({
              ...now,
              draft: { ...now.draft, ...change },
              ...(change.country === undefined ? {} : { refused: false }),
            }))
          }
          onNext={() => update({ step: "consent" })}
        />
      );
      break;
    case "consent":
      body = (
        <ConsentStep
          name={name}
          mark={flow.mark}
          create="age.give"
          onMark={(mark) => update({ mark })}
          onWhole={onWhole}
          onCreate={give}
        />
      );
      break;
    case "teen":
      body = <TeenStep name={name} country={flow.draft.country} again onDone={close} />;
      break;
  }
  const title =
    flow.step === "age"
      ? words.text("add.age-title")
      : flow.step === "consent"
        ? words.text("add.consent-title")
        : words.text("add.teen-title", { name });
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
          <div className="nt-add-bar">
            {flow.step === "consent" ? (
              <button
                type="button"
                className="nt-link nt-back"
                onClick={() => update({ step: "age" })}
              >
                <Icon value="back" />
                {words.text("icon.back")}
              </button>
            ) : (
              <span />
            )}
            <span className="nt-add-step">
              {flow.step === "teen"
                ? words.text("age.title", { name })
                : words.text("age.step", { name, step: flow.step === "age" ? "1" : "2" })}
            </span>
            <IconButton value="close" onClick={close} />
          </div>
          {flow.step === "teen" ? <Avatar code={flow.draft.avatar} size="profile" /> : null}
        </>
      }
    >
      {body}
      {waiting ? <OpeningWindow words="age.giving" /> : null}
    </Screen>
  );
}
