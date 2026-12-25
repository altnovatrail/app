// What an adult sets of a profile, with no DOM (the contract): the form as a profile gives it,
// only what changed for UpdateProfile — never a value the build does not know written back —, a
// profile with another's settings, and the message the tabs tell each other by.
import {
  HintMode,
  type Profile,
  ProfileSchema,
  VoicingSpeed,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import {
  accountIn,
  accountMessage,
  asGiven,
  changed,
  deletedMessage,
  deletedOf,
  formOf,
  type ProfileForm,
  profileMessage,
  profileOf,
  settingsOf,
  withSettings,
} from "./settings.ts";

type Init = MessageInitShape<typeof ProfileSchema>;

function profile(init: Init = {}) {
  const defaults: Init = {
    profileId: "p1",
    owner: true,
    pseudonym: "Ёжик",
    ageCategory: "adult",
    presentationStyle: { voicing: { enabled: false, speed: VoicingSpeed.NORMAL } },
  };
  return create(ProfileSchema, { ...defaults, ...init } as Init);
}

describe("formOf", () => {
  it("shows the profile's settings as the build reads them", () => {
    expect(
      formOf(
        profile({
          avatar: "moon",
          interfaceLanguage: "ru",
          presentationStyle: { voicing: { enabled: true, speed: VoicingSpeed.SLOW } },
          hintMode: HintMode.QUESTIONS_ONLY,
        }),
      ),
    ).toEqual({
      pseudonym: "Ёжик",
      avatar: "moon",
      voicing: true,
      speed: VoicingSpeed.SLOW,
      hintMode: HintMode.QUESTIONS_ONLY,
      answerByTap: false,
      language: "ru",
    });
    expect(formOf(profile({ answerByTap: true })).answerByTap).toBe(true);
  });

  it("reads a value it does not know as the contract says", () => {
    const form = formOf(
      profile({
        interfaceLanguage: "ru-RU",
        presentationStyle: { voicing: { speed: 7 as VoicingSpeed } },
      }),
    );
    expect(form).toMatchObject({
      voicing: false,
      speed: VoicingSpeed.NORMAL,
      hintMode: HintMode.SHOW_WHERE,
      language: "ru",
    });
    // A tag the build has no language of, and none at all, are the device's language.
    expect(formOf(profile({ interfaceLanguage: "kk-KZ" })).language).toBeUndefined();
    expect(formOf(profile()).language).toBeUndefined();
  });
});

describe("changed, as the settings sent", () => {
  const same = (of = profile()): ProfileForm => formOf(of);
  const changes = (of: Profile, form: ProfileForm) => {
    const change = changed(of, form);
    return Object.keys(change).length === 0 ? undefined : settingsOf(change);
  };

  it("is none when nothing changed", () => {
    expect(changes(profile(), same())).toBeUndefined();
  });

  it("names only the fields that changed", () => {
    expect(
      changes(profile(), { ...same(), pseudonym: "Ёж", hintMode: HintMode.QUESTIONS_ONLY }),
    ).toEqual({
      pseudonym: "Ёж",
      hintMode: HintMode.QUESTIONS_ONLY,
    });
  });

  it("names the avatar chosen, and never writes back one the build does not know", () => {
    expect(changes(profile(), { ...same(), avatar: "leaf" })).toEqual({ avatar: "leaf" });
    const newer = profile({ avatar: "comet" });
    expect(changes(newer, same(newer))).toBeUndefined();
    expect(changes(newer, { ...same(newer), avatar: "sun" })).toEqual({ avatar: "sun" });
  });

  it("names whether voicing is on apart from its speed", () => {
    expect(changes(profile(), { ...same(), voicing: true })).toEqual({
      voicing: { enabled: true },
    });
    expect(changes(profile(), { ...same(), speed: VoicingSpeed.SLOW })).toEqual({
      voicing: { speed: VoicingSpeed.SLOW },
    });
  });

  it("names the hint mode chosen, and never writes back the one a profile names none of", () => {
    expect(changes(profile(), { ...same(), hintMode: HintMode.QUESTIONS_ONLY })).toEqual({
      hintMode: HintMode.QUESTIONS_ONLY,
    });
    const none = profile({ hintMode: HintMode.UNSPECIFIED });
    expect(changes(none, same(none))).toBeUndefined();
  });

  it("names the answer by a tap turned on, and turned off", () => {
    expect(changes(profile(), { ...same(), answerByTap: true })).toEqual({ answerByTap: true });
    const on = profile({ answerByTap: true });
    expect(changes(on, same(on))).toBeUndefined();
    expect(changes(on, { ...same(on), answerByTap: false })).toEqual({ answerByTap: false });
  });

  it("names the language chosen, and never writes back a tag the build reads its own way", () => {
    expect(changes(profile(), { ...same(), language: "ru" })).toEqual({ interfaceLanguage: "ru" });
    const regional = profile({ interfaceLanguage: "ru-RU" });
    expect(changes(regional, same(regional))).toBeUndefined();
    expect(changes(regional, { ...same(regional), language: "en" })).toEqual({
      interfaceLanguage: "en",
    });
    const unknown = profile({ interfaceLanguage: "kk-KZ" });
    expect(changes(unknown, same(unknown))).toBeUndefined();
  });

  it("never writes back a value the build reads its own way, unless the adult changed it", () => {
    const unknown = profile({
      interfaceLanguage: "ru-RU",
      presentationStyle: { voicing: { speed: 7 as VoicingSpeed } },
    });
    expect(changes(unknown, same(unknown))).toBeUndefined();
    expect(changes(unknown, { ...same(unknown), speed: VoicingSpeed.SLOW })).toEqual({
      voicing: { speed: VoicingSpeed.SLOW },
    });
  });
});

describe("withSettings", () => {
  it("takes the profile api gave, and keeps the open attempt and lesson runs as the tab has them", () => {
    const before = profile({
      interfaceLanguage: "ru",
      grade: 3,
      openAttempt: { attemptId: "a1" },
      openLessonRuns: [{ lessonRunId: "r1" }],
    } as Init);
    const from = profile({
      pseudonym: "Ёж",
      hintMode: HintMode.QUESTIONS_ONLY,
      workStorage: true,
      openAttempt: { attemptId: "a9" },
    } as Init);
    const after = withSettings(before, from);
    expect(after).toMatchObject({
      pseudonym: "Ёж",
      hintMode: HintMode.QUESTIONS_ONLY,
      workStorage: true,
    });
    expect(after.openAttempt?.attemptId).toBe("a1");
    expect(after.openLessonRuns.map((run) => run.lessonRunId)).toEqual(["r1"]);
    expect("openAttempt" in withSettings(profile(), from)).toBe(false);
    // An optional field api gave absent is no field at all.
    expect("interfaceLanguage" in after).toBe(false);
    expect("grade" in after).toBe(false);
    expect(withSettings(before, create(ProfileSchema, { profileId: "p1" }))).not.toHaveProperty(
      "presentationStyle",
    );
  });

  it("stays the profile GetAccount gave, however many settings it took since", () => {
    const given = profile();
    const once = withSettings(given, profile({ pseudonym: "Ёж" }));
    const twice = withSettings(once, profile({ pseudonym: "Ёжик" }));
    expect(asGiven(given)).toBe(given);
    expect(asGiven(once)).toBe(given);
    expect(asGiven(twice)).toBe(given);
  });
});

describe("the message of a profile deleted", () => {
  it("carries its ID, and gives it back", () => {
    expect(deletedOf(structuredClone(deletedMessage("c1")))).toBe("c1");
  });

  it("is none for what is not one", () => {
    expect(deletedOf("c1")).toBeUndefined();
    expect(deletedOf(null)).toBeUndefined();
    expect(deletedOf({ deleted: "" })).toBeUndefined();
    expect(deletedOf({ deleted: 7 })).toBeUndefined();
    expect(deletedOf(profileMessage(profile()))).toBeUndefined();
  });
});

describe("the message of a profile changed", () => {
  it("carries the profile in binary, and gives it back", () => {
    const sent = profile({ pseudonym: "Ёж", interfaceLanguage: "ru" });
    const message = profileMessage(sent);
    expect(message.profile).toBeInstanceOf(Uint8Array);
    expect(profileOf(structuredClone(message))).toMatchObject({
      profileId: "p1",
      pseudonym: "Ёж",
      interfaceLanguage: "ru",
    });
  });

  it("is none for what is not one", () => {
    expect(profileOf("ru")).toBeUndefined();
    expect(profileOf(null)).toBeUndefined();
    expect(profileOf({ profile: "p1" })).toBeUndefined();
    expect(profileOf({ profile: new Uint8Array([0xff, 0xff, 0xff]) })).toBeUndefined();
  });
});

describe("the message of the account", () => {
  it("carries what came of the account, and gives it back", () => {
    expect(accountIn(structuredClone(accountMessage()))).toBe("changed");
    expect(accountIn(structuredClone(accountMessage("deleted")))).toBe("deleted");
  });

  it("is none for what is not one", () => {
    expect(accountIn("changed")).toBeUndefined();
    expect(accountIn(null)).toBeUndefined();
    expect(accountIn({ account: "gone" })).toBeUndefined();
    expect(accountIn(deletedMessage("c1"))).toBeUndefined();
  });
});
