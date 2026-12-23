// The dark card over the sky that a profile opens on before its home, as the mockup's `teen-consent`,
// `notice-child` and `teen-keep`: the app's name, the profile's avatar, the heading and what the card
// says. A learner's own consent, their own text and the question of keeping their works stand on it.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type { ReactNode } from "react";
import { Brand } from "../app/Brand.tsx";
import { Screen } from "../app/Screen.tsx";
import { Loading, Sk } from "../app/Skeleton.tsx";
import { Avatar } from "./Avatar.tsx";
import { Stars } from "./Stars.tsx";

export function OwnCard({
  learner,
  title,
  step,
  children,
}: {
  readonly learner: Profile;
  readonly title: string;
  /** Which step this is, over the title. */
  readonly step?: string | undefined;
  readonly children: ReactNode;
}) {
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
          <span className="nt-own-avatar">
            <Avatar code={learner.avatar} size="profile" />
          </span>
          {step === undefined ? null : <p className="nt-own-step">{step}</p>}
        </>
      }
    >
      {children}
    </Screen>
  );
}

/** The shapes of a gist while its text is read. */
export function GistLoading() {
  return (
    <Loading className="nt-gist">
      <Sk width="4rem" height="0.6875rem" radius="0.25rem" />
      <Sk height="0.875rem" radius="0.25rem" />
      <Sk height="0.875rem" radius="0.25rem" />
      <Sk height="0.875rem" radius="0.25rem" />
      <Sk width="60%" height="0.875rem" radius="0.25rem" />
    </Loading>
  );
}
