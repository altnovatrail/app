// What an adult sets of a profile in the section for adults (the contract): the
// form of the profile's page as the profile gives it, and the settings `UpdateProfile` sends — only
// those that changed, so that a value the build does not know is never written back; the profile
// api gave after a change, with what the tab learnt itself of its open attempt and lesson runs,
// which stays the profile GetAccount gave for that; and the messages the other tabs hear of a
// change by — of a profile, of its deletion, and of the account deactivated or returned. No DOM.
import {
  HintMode,
  type Profile,
  ProfileSchema,
  type ProfileSettingsSchema,
  VoicingSpeed,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { fromBinary, type MessageInitShape, toBinary } from "@bufbuild/protobuf";
import { type Language, lookup } from "../i18n/language.ts";

/** The settings of a profile's page, each as the build shows it. */
export interface ProfileForm {
  /** The pseudonym, trimmed: the page checks it before it asks (`pseudonymOf`). */
  readonly pseudonym: string;
  /** The code of the avatar as the profile gives it, empty for none: one the build does not know too. */
  readonly avatar: string;
  readonly voicing: boolean;
  readonly speed: VoicingSpeed.NORMAL | VoicingSpeed.SLOW;
  readonly hintMode: HintMode.QUESTIONS_ONLY | HintMode.SHOW_WHERE;
  /** The answer options of a task stand open at once, and a tap answers. */
  readonly answerByTap: boolean;
  /**
   * The language of the learner's screens, as the build reads the profile's tag; none for a profile
   * with none, or with one the build does not have, whose screens are in the device's language.
   */
  readonly language: Language | undefined;
}

/** The hint mode a profile has: "Show where" for one that names none, as a new profile's. */
export function hintModeOf(
  profile: Pick<Profile, "hintMode">,
): HintMode.QUESTIONS_ONLY | HintMode.SHOW_WHERE {
  return profile.hintMode === HintMode.QUESTIONS_ONLY
    ? HintMode.QUESTIONS_ONLY
    : HintMode.SHOW_WHERE;
}

/**
 * The form as the profile gives it: a speed the build does not know is normal, as the contract's
 * enum says, a hint mode "Show where", a new profile's, and voicing not said is off.
 */
export function formOf(profile: Profile): ProfileForm {
  const voicing = profile.presentationStyle?.voicing;
  return {
    pseudonym: profile.pseudonym,
    avatar: profile.avatar,
    voicing: voicing?.enabled === true,
    speed: voicing?.speed === VoicingSpeed.SLOW ? VoicingSpeed.SLOW : VoicingSpeed.NORMAL,
    hintMode: hintModeOf(profile),
    answerByTap: profile.answerByTap,
    language:
      profile.interfaceLanguage === undefined ? undefined : lookup(profile.interfaceLanguage),
  };
}

export type Settings = MessageInitShape<typeof ProfileSettingsSchema>;

/**
 * The settings that changed against the form as the profile gives it, for `UpdateProfile`: none
 * when nothing did. A field the form shows as the build reads it — an unknown speed — goes only
 * once the adult changed it.
 */
export function changes(profile: Profile, form: ProfileForm): Settings | undefined {
  const before = formOf(profile);
  const voicing = {
    ...(form.voicing === before.voicing ? {} : { enabled: form.voicing }),
    ...(form.speed === before.speed ? {} : { speed: form.speed }),
  };
  const settings: Settings = {
    ...(form.pseudonym === before.pseudonym ? {} : { pseudonym: form.pseudonym }),
    ...(form.avatar === before.avatar ? {} : { avatar: form.avatar }),
    ...(Object.keys(voicing).length === 0 ? {} : { voicing }),
    ...(form.hintMode === before.hintMode ? {} : { hintMode: form.hintMode }),
    ...(form.answerByTap === before.answerByTap ? {} : { answerByTap: form.answerByTap }),
    ...(form.language === before.language || form.language === undefined
      ? {}
      : { interfaceLanguage: form.language }),
  };
  return Object.keys(settings).length === 0 ? undefined : settings;
}

/** Each profile as GetAccount gave it, by the profiles made from it with other settings. */
const given = new WeakMap<Profile, Profile>();

/**
 * The profile as GetAccount gave it, which what a tab learnt of the profile since — its open
 * attempt and lesson runs — is kept by: other settings do not make it another.
 */
export function asGiven(profile: Profile): Profile {
  return given.get(profile) ?? profile;
}

/**
 * The profile as api gave it after a change, `from`, with the open attempt and the lesson runs the
 * tab has: those the tab learns itself, as they begin and end on its screens, and an
 * answer about settings neither brings back one that ended nor loses one begun. Whatever else api
 * gave — every setting, a field the contract adds to them among them — is api's. The profile
 * GetAccount gave stays the same.
 */
export function withSettings(profile: Profile, from: Profile): Profile {
  const next: Profile = { ...from, openLessonRuns: profile.openLessonRuns };
  // An optional field absent is no field, not one set to undefined.
  if (profile.openAttempt === undefined) delete next.openAttempt;
  else next.openAttempt = profile.openAttempt;
  given.set(next, asGiven(profile));
  return next;
}

/** The channel the tabs of app tell each other of a profile changed on. */
export const PROFILES_CHANNEL = "novatrail-profiles";

/** What a tab tells the others of a profile api changed: the profile as api gave it, in binary. */
export interface ProfileMessage {
  readonly profile: Uint8Array;
}

export function profileMessage(profile: Profile): ProfileMessage {
  return { profile: toBinary(ProfileSchema, profile) };
}

/** What a tab tells the others of a profile api deleted: its ID. */
export interface DeletedMessage {
  readonly deleted: string;
}

export function deletedMessage(profileId: string): DeletedMessage {
  return { deleted: profileId };
}

/**
 * What a tab tells the others of the account: api deactivated or returned it, and they read it
 * again, or deleted it, and they leave it as this tab does.
 */
export interface AccountMessage {
  readonly account: "changed" | "deleted";
}

export function accountMessage(what: AccountMessage["account"] = "changed"): AccountMessage {
  return { account: what };
}

/** What a message of another tab tells of the account, if it is one. */
export function accountIn(data: unknown): AccountMessage["account"] | undefined {
  if (typeof data !== "object" || data === null || !("account" in data)) return undefined;
  return data.account === "changed" || data.account === "deleted" ? data.account : undefined;
}

/** The ID of the profile a message of another tab tells is deleted; none for another message. */
export function deletedOf(data: unknown): string | undefined {
  if (typeof data !== "object" || data === null || !("deleted" in data)) return undefined;
  const { deleted } = data;
  return typeof deleted === "string" && deleted !== "" ? deleted : undefined;
}

/** The profile a message of another tab names; none for a message that is not one. */
export function profileOf(data: unknown): Profile | undefined {
  if (typeof data !== "object" || data === null || !("profile" in data)) return undefined;
  const { profile } = data;
  if (!(profile instanceof Uint8Array)) return undefined;
  try {
    return fromBinary(ProfileSchema, profile);
  } catch {
    return undefined;
  }
}
