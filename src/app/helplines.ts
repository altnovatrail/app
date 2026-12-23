// The helplines a learner under 18 is shown in Help, by the country of their profile. A wrong number
// here can harm a child: each is read at the helpline's own site, never taken from memory or a list,
// and `record` names what was read, on the day `checked`, in spec's docs/sources.md. They are read
// again every quarter; a number that changed is changed there and here the same day, and app is
// released at once. A country with no entry shows no number, never another country's. No DOM.
import type { Country } from "@altnovatrail/spec/consentagev1";

export interface Helpline {
  /** The name it goes by, in its own language, which is `language`. */
  readonly name: string;
  readonly language: string;
  /** As its site prints it, its groups apart by hyphens. */
  readonly number: string;
  /**
   * Both, by its own words: Help says "It's free, day and night" of every line. One that is not needs
   * other words first.
   */
  readonly free: true;
  readonly dayAndNight: true;
  /**
   * It calls an interpreter for a caller who asks in English. Help then says "They answer in English" of
   * all the lines of the country: one in another language beside it needs other words first.
   */
  readonly interpreter?: true;
}

export interface CountryHelplines {
  /** The first is the one a child dials most easily. */
  readonly lines: readonly [Helpline, ...Helpline[]];
  /** The emergency number, for danger right now. */
  readonly emergency: string;
  readonly checked: string;
  readonly record: string;
}

export const HELPLINES: Partial<Readonly<Record<Country, CountryHelplines>>> = {
  US: {
    lines: [
      {
        name: "988 Lifeline",
        language: "en",
        number: "988",
        free: true,
        dayAndNight: true,
        interpreter: true,
      },
      {
        name: "Boys Town National Hotline",
        language: "en",
        number: "1-800-448-3000",
        free: true,
        dayAndNight: true,
      },
    ],
    emergency: "911",
    checked: "2026-12-23",
    record: "sources 13.1 spec",
  },
};

/** The helplines of the country of a profile, a code of ISO 3166-1; none for one with no record. */
export function helplinesOf(country: string): CountryHelplines | undefined {
  return Object.hasOwn(HELPLINES, country) ? HELPLINES[country as Country] : undefined;
}
