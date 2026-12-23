// The choice of the learner, as the mockup's `who`, `who-1`, `who-2` and `who-3`: on the sign-in's
// sky with stars of its own, each profile a dark card — its avatar and pseudonym, whose profile it
// is, and "Start" —, the owner's first; then "Add a learner" a card of glass, "A child or a teen"
// under it. While the account holds a child, the owner's card carries a lock and the line under
// the heading says so: the owner's profile, as adding a learner once the PIN is set, opens with the
// grown-ups' PIN, which the gate asks. Four cards are narrower; at three children the card to add
// is gone, and the count stands under the heading in its place. A teen's card whose profile waits
// for their own consent says so, and so does one whose age is to be given again: shut till then — its
// country raised its age of digital consent, or a new category waits for a parent's consent — it
// carries the lock and opens with the PIN on the steps of the age; only due once a year, it opens as
// any other, and the adult gives the age in Settings. A child's card deactivated by the owner is
// muted in its place — its edge dashed, its avatar greyed, "Deactivated" under the name and "Open" a
// pill of glass —, with the lock but for a teen who agreed themselves: the gate opens its window,
// past the PIN where it has the lock. The owner's card says "New terms to read" while a legal text
// waits for their answer, which their profile then opens with. Above, the name, and the sign-out a pill of glass; the section for
// adults opens from the profile's menu once a learner is chosen. On the first sign-in it asks the
// browser to keep the site's data, with no line of its own: the adult who just signed in is the one
// who sees Firefox's prompt.
import { ConsentNeed, type Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { useEffect, useId } from "react";
import { Brand } from "../app/Brand.tsx";
import { Icon } from "../app/Icon.tsx";
import { Screen } from "../app/Screen.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { siteStorage } from "../storage/browser.ts";
import { Avatar } from "./Avatar.tsx";
import { ageShut, childrenFull, waitsForOwn } from "./children.ts";
import { agreedSelf, profileOff } from "./deactivation.ts";
import { Stars } from "./Stars.tsx";

export interface ChooseScreenProps {
  /** The owner has a text to read and answer: the card of their profile says so. */
  readonly asked?: boolean;
  /** The account's profiles: the owner's, and the children's. */
  readonly profiles: readonly Profile[];
  readonly first: boolean;
  readonly onChoose: (profile: Profile) => void;
  /** "Add a learner": none while the screen has no way to add one, as in a test of its look. */
  readonly onAdd?: () => void;
  readonly onSignOut: () => void;
}

export function ChooseScreen({
  profiles,
  first,
  asked = false,
  onChoose,
  onAdd,
  onSignOut,
}: ChooseScreenProps) {
  const { words } = useLanguage();
  const id = useId();
  useEffect(() => {
    if (first) void siteStorage.persist();
  }, [first]);
  const owners = profiles.filter((profile) => profile.owner);
  const children = profiles.filter((profile) => !profile.owner);
  const shown = [...owners, ...children];
  const locked = children.length > 0;
  const full = childrenFull(profiles);
  const cards = shown.length + (full ? 0 : 1);
  return (
    <Screen
      title={words.text("choose.title")}
      layout="who"
      before={
        <>
          <Stars />
          <div className="nt-profiles-top">
            <Brand className="nt-brand" />
            <button type="button" className="nt-who-out" onClick={onSignOut}>
              <Icon value="sign-out" />
              {words.text("signout.button")}
            </button>
          </div>
        </>
      }
    >
      <p className="nt-lead">
        {words.text(full ? "choose.full" : locked ? "choose.intro-locked" : "choose.intro")}
      </p>
      <ul className="nt-learners" data-cards={cards >= 4 ? "four" : undefined}>
        {shown.map((profile) => {
          const off = profileOff(profile);
          const shut = !profile.owner && !off && ageShut(profile);
          const line = profile.owner
            ? asked
              ? "choose.asked"
              : "choose.owner"
            : off
              ? "choose.off"
              : shut
                ? profile.consent?.need === ConsentNeed.PARENT
                  ? "choose.waits-parent"
                  : "choose.age"
                : waitsForOwn(profile)
                  ? "choose.waits"
                  : profile.ageCheckDue
                    ? "choose.age-due"
                    : "choose.learner";
          const pinned = (profile.owner && locked) || shut || (off && !agreedSelf(profile));
          return (
            <li
              key={profile.profileId}
              data-off={off || undefined}
              data-asked={(profile.owner && asked) || undefined}
            >
              {/* Named by the pseudonym alone, whose profile it is its description; the button
                  covers the whole card, and "Start" is the card's look, not a second button. */}
              <button
                type="button"
                className="nt-learner"
                aria-describedby={`${id}-${profile.profileId}`}
                onClick={() => onChoose(profile)}
              >
                <span className="nt-learner-avatar">
                  <Avatar code={profile.avatar} size="large" />
                  {pinned ? (
                    <span className="nt-learner-lock" aria-hidden="true">
                      <Icon value="pin-lock" />
                    </span>
                  ) : null}
                </span>
                <span className="nt-learner-name">{profile.pseudonym}</span>
              </button>
              <p id={`${id}-${profile.profileId}`} className="nt-learner-line">
                {words.text(line)}
                {pinned ? (
                  <span className="nt-hidden-label"> · {words.text("choose.locked")}</span>
                ) : null}
              </p>
              <span className="nt-learner-start" aria-hidden="true">
                {words.text(off ? "choose.open" : "choose.start")}
              </span>
            </li>
          );
        })}
        {full ? null : (
          <li className="nt-learner-add">
            <button
              type="button"
              className="nt-learner"
              disabled={onAdd === undefined}
              aria-describedby={`${id}-add`}
              onClick={onAdd}
            >
              <span className="nt-avatar nt-avatar-large nt-avatar-add">
                <Icon value="add" />
              </span>
              <span className="nt-learner-name">{words.text("choose.add")}</span>
            </button>
            <p id={`${id}-add`} className="nt-learner-line">
              {words.text("choose.add-why")}
            </p>
          </li>
        )}
      </ul>
    </Screen>
  );
}
