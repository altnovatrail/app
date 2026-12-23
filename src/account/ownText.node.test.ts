// A learner's own text, with no DOM: which text is a profile's, what its opening does with it, and
// its gist as sentences.
import {
  ConsentGiver,
  ConsentNeed,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";
import { atOpening, gistPhrases, noticeOf, sentences } from "./ownText.ts";

const CHILD = create(ProfileSchema, { profileId: "c1", ageCategory: "under_13" });
const TEEN = create(ProfileSchema, {
  profileId: "c2",
  ageCategory: "from_consent_to_18",
  consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
});

describe("a learner's own text", () => {
  it("is a child's under 13, a teen's up to 18, and none for an adult", () => {
    expect(noticeOf(CHILD)).toBe("child-notice");
    expect(noticeOf({ ageCategory: "from_13_to_consent" })).toBe("teen-notice");
    expect(noticeOf(TEEN)).toBe("teen-notice");
    expect(noticeOf({ ageCategory: "adult" })).toBeUndefined();
  });

  it("is shown at the first opening and at a newer version, and kept as read by who has just agreed", () => {
    expect(atOpening(false, undefined, { version: 1 })).toBe("show");
    expect(atOpening(false, 1, { version: 1 })).toBeUndefined();
    expect(atOpening(false, 1, { version: 2 })).toBe("show");
    expect(atOpening(false, undefined, undefined)).toBeUndefined();
    expect(atOpening(true, undefined, { version: 1 })).toBe("keep");
    expect(atOpening(true, 1, { version: 2 })).toBe("show");
  });

  it("is a sentence a line, each said in the gist's language", () => {
    expect(sentences("We keep it. Do you? Yes!\nFor 1.5 years.")).toEqual([
      "We keep it.",
      "Do you?",
      "Yes!",
      "For 1.5 years.",
    ]);
    expect(sentences("")).toEqual([]);
    expect(gistPhrases({ summary: "Раз. Два.", summaryLanguage: "ru" })).toEqual([
      { text: "Раз.", language: "ru" },
      { text: "Два.", language: "ru" },
    ]);
    expect(gistPhrases({ summary: "One.", summaryLanguage: "" })).toEqual([
      { text: "One.", language: "en" },
    ]);
  });
});
