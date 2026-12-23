// The screens in forced colours, a mode of the browser's context from the start, as canvas
// has it: the system's colours take the theme's, nothing of app turns them off, a button keeps its
// border and the focus its ring.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../theme/theme.css";
import { ProfileSchema } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { TutorReply } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { GetMapHistoryResponseSchema } from "@altnovatrail/contracts/novatrail/api/v1/progress_pb.js";
import type { MosaicModule } from "@altnovatrail/skill-map/mosaic-counts";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { ProfilePage } from "../adults/ProfilePage.tsx";
import { ApiProvider } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { Offline } from "../boot/Screens.tsx";
import { ProgressChart } from "../cognitive/ProgressChart.tsx";
import { LanguagePill } from "../i18n/LanguagePill.tsx";
import { settledViolations } from "../test/a11y.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { ReportProblem } from "../tutor/ReportProblem.tsx";

describe("forced colours", () => {
  it("are on, and a button keeps its border and the focus its ring", async () => {
    expect(matchMedia("(forced-colors: active)").matches).toBe(true);
    render(inLanguage(<Offline onRetry={() => {}} />));
    const button = page.getByRole("button", { name: "Try again" }).element() as HTMLElement;
    const style = getComputedStyle(button);
    expect(style.borderTopStyle).toBe("solid");
    expect(style.forcedColorAdjust).toBe("auto");
    await userEvent.tab();
    expect(document.activeElement).toBe(button);
    expect(getComputedStyle(button).outlineStyle).toBe("solid");
    expect(await settledViolations()).toEqual([]);
  });

  it("keep the fields and choices of a profile's page in the system's colours", async () => {
    const profile = create(ProfileSchema, { profileId: "p1", owner: true, pseudonym: "Ёжик" });
    render(
      inLanguage(
        <ApiProvider value={{} as Api}>
          <ProfilePage
            device={memoryDevice().device}
            profile={profile}
            onSaved={() => {}}
            onFailed={() => {}}
          />
        </ApiProvider>,
      ),
    );
    const radio = page.getByRole("radio", { name: "Show where" }).element() as HTMLElement;
    expect(getComputedStyle(radio).forcedColorAdjust).toBe("auto");
    expect(radio).toBeChecked();
    // The switch is drawn, not native: it keeps its track's edge and its knob in the system's colours.
    const track = getComputedStyle(document.querySelector(".nt-set-switch") as Element);
    expect(track.forcedColorAdjust).toBe("none");
    expect(track.boxShadow).not.toBe("none");
    expect(await settledViolations()).toEqual([]);
  });

  it("keep the text and the kinds of a report in the system's colours, its border too", async () => {
    render(
      inLanguage(
        <ApiProvider value={{} as Api}>
          <ReportProblem
            profileId="p1"
            attemptId="a1"
            said={{ text: "Count the gaps.", reply: TutorReply.RUNG, rung: 1 }}
          />
        </ApiProvider>,
      ),
    );
    await userEvent.click(page.getByRole("button", { name: "Report a problem" }));
    const text = page.getByRole("textbox").element() as HTMLElement;
    expect(getComputedStyle(text).forcedColorAdjust).toBe("auto");
    expect(getComputedStyle(text).borderTopStyle).toBe("solid");
    const radio = page.getByRole("radio", { name: "Wrong" }).element() as HTMLElement;
    expect(getComputedStyle(radio).forcedColorAdjust).toBe("auto");
    expect(await settledViolations()).toEqual([]);
  });

  it("draw a button that is aria-disabled in GrayText, as one that is disabled", () => {
    render(
      <>
        <button type="button" disabled>
          Off
        </button>
        <button type="button" aria-disabled="true">
          Pending
        </button>
        <button type="button">On</button>
      </>,
    );
    const colour = (name: string) =>
      getComputedStyle(page.getByRole("button", { name }).element() as HTMLElement).color;
    expect(colour("Pending")).toBe(colour("Off"));
    expect(colour("Pending")).not.toBe(colour("On"));
  });

  it("keep the chosen language told from the others by more than colour", async () => {
    render(inLanguage(<LanguagePill />, "ru"));
    await userEvent.click(page.getByRole("button", { name: "Язык: Русский" }).element());
    // The tick of the chosen one, drawn in the colour of its text.
    const tick = (name: string) =>
      page.getByRole("button", { name, exact: true }).element().querySelector("svg");
    expect(tick("Русский")?.checkVisibility()).toBe(true);
    expect(tick("English")).toBeNull();
  });

  it("keep a lesson's choice picked underlined, its edge a shadow they take away", () => {
    render(
      <fieldset className="nt-walk-choices">
        <button type="button" className="nt-walk-choice" aria-pressed="true" data-tone="right">
          Picked
        </button>
        <button type="button" className="nt-walk-choice" aria-pressed="false">
          Other
        </button>
      </fieldset>,
    );
    const style = (name: string) =>
      getComputedStyle(page.getByRole("button", { name }).element() as HTMLElement);
    expect(style("Picked").textDecorationLine).toBe("underline");
    expect(style("Other").textDecorationLine).toBe("none");
  });

  it("keep the chart's lines, its marks and the week chosen in colours of the system's", () => {
    const M = "example/m";
    const modules = [
      {
        manifest: { id: M, title: "Module", subject: "maths" },
        graph: {
          skills: {
            a: { title: "Counting", assessability: "verdict" },
            c: { title: "Halves", assessability: "verdict" },
          },
        },
        tiers: { a: 1, c: 1 },
        areas: { a: "logic", c: "numbers" },
      },
    ] as unknown as MosaicModule[];
    const week = (day: number, skills: readonly string[]) => ({
      beginsAt: timestampFromDate(new Date(Date.UTC(2026, 10, day))),
      modules: [
        {
          moduleId: M,
          skills: skills.map((skill) => ({ skill, evidenceCount: 6, masteryBand: "b1" })),
        },
      ],
    });
    const answer = create(GetMapHistoryResponseSchema, {
      weeks: [week(16, []), week(23, ["a"]), week(30, ["a", "c"])],
      goalItems: [
        {
          item: { item: { case: "area", value: "logic" } },
          setAt: timestampFromDate(new Date(Date.UTC(2026, 10, 24))),
        },
      ],
    });
    render(
      inLanguage(
        <ProgressChart
          history={{ answer, zone: "UTC", at: new Date(Date.UTC(2026, 11, 3)) }}
          index={2}
          area="logic"
          areas={["logic", "numbers"]}
          modules={modules}
          goal={null}
        />,
      ),
    );
    const style = (selector: string) =>
      getComputedStyle(document.querySelector(selector) as Element);
    const all = style('.nt-prog-line[data-line="all"]');
    const area = style('.nt-prog-line[data-line="area"]');
    const other = style('.nt-prog-line[data-line="other"]');
    expect(all.forcedColorAdjust).toBe("none");
    expect(new Set([all.stroke, area.stroke, other.stroke]).size).toBe(3);
    expect(style('.nt-prog-dot[data-line="area"]').backgroundColor).toBe(area.stroke);
    expect(style(".nt-prog-cursor").borderLeftStyle).toBe("dashed");
    expect(style(".nt-prog-cursor").borderLeftColor).toBe(all.stroke);
    expect(style(".nt-prog-vline:not(.nt-prog-cursor)").borderLeftColor).toBe(area.stroke);
    expect(style(".nt-prog-mark").borderTopStyle).toBe("solid");
    expect(style(".nt-prog-grid").backgroundColor).toBe(other.stroke);
    expect(style('.nt-prog-swatch[data-line="other"]').backgroundColor).toBe(other.stroke);
  });
});
