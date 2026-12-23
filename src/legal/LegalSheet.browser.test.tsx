// The sheet of a legal text in the browser: a long gist makes the whole card scroll, which
// holds what takes the focus, so that Safari scrolls it from the keyboard (О-24); the gist is no box
// that scrolls and no stop of Tab.
import {
  type LegalText,
  LegalTextSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { create } from "@bufbuild/protobuf";
import { cleanup, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { inLanguage } from "../test/language.tsx";
import { expectLoaded, expectLoading } from "../test/loading.ts";
import { fakeSpeech, voice } from "../test/speech.ts";
import "../theme/theme.css";
import { SpeechProvider } from "../voice/VoicingContext.tsx";
import { LegalSheet, type LegalSheetProps } from "./LegalSheet.tsx";

function policy(summary: string): LegalText {
  return create(LegalTextSchema, {
    id: "privacy-policy",
    version: 2,
    inForceSince: "2026-11-11",
    body: "# Privacy Policy\n\nText.\n",
    summary,
    summaryLanguage: "en",
  });
}

function sheet(summary: string) {
  const versions = {
    status: "done",
    value: { current: policy(summary), next: undefined },
    retry: () => {},
  } as const;
  return render(
    inLanguage(
      <LegalSheet id="privacy-policy" versions={versions} onClose={() => {}} onPage={() => {}} />,
    ),
  );
}

describe("a legal text's sheet while its text is read", () => {
  it("opens at once, its heading and close as they will stand, the chip and the gist as shapes", () => {
    const sheet = (versions: LegalSheetProps["versions"]) =>
      inLanguage(
        <LegalSheet id="privacy-policy" versions={versions} onClose={() => {}} onPage={() => {}} />,
      );
    const { rerender } = render(sheet({ status: "loading", retry: () => {} }));
    const card = screen.getByRole("dialog", { name: "Privacy Policy" });
    expect(card).toHaveAttribute("open");
    expect(screen.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Close" })).toBeVisible();
    expectLoading(card, 4);
    rerender(
      sheet({
        status: "done",
        value: { current: policy("In short."), next: undefined },
        retry: () => {},
      }),
    );
    expect(screen.getByText("In short.")).toBeVisible();
    expect(screen.getByText("Version 2, in force since November 11, 2026")).toBeVisible();
    expectLoaded(card);
  });
});

describe("the sheet of a learner's own text", () => {
  it("is a sentence a line, and is read aloud", async () => {
    const speech = fakeSpeech([voice("Samantha", "en-US", { isDefault: true })]);
    const text = { ...policy("We keep your work. You can take it."), id: "child-notice" };
    render(
      inLanguage(
        <SpeechProvider value={speech.speech}>
          <LegalSheet
            id="child-notice"
            versions={{
              status: "done",
              value: { current: text, next: undefined },
              retry: () => {},
            }}
            onClose={() => {}}
            onPage={() => {}}
          />
        </SpeechProvider>,
      ),
    );
    expect(screen.getByRole("dialog", { name: "For you" })).toBeVisible();
    const gist = screen.getByRole("region", { name: "In short" });
    expect([...gist.querySelectorAll("p")].map((line) => line.textContent)).toEqual([
      "We keep your work.",
      "You can take it.",
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Read aloud" }));
    expect(speech.texts()).toEqual(["We keep your work.", "You can take it."]);
    cleanup();
    sheet("In short.");
    expect(screen.queryByRole("button", { name: "Read aloud" })).toBeNull();
  });
});

describe("the gist of a legal text's sheet", () => {
  it("makes the whole card scroll when it is long, the focus in the card", async () => {
    sheet(Array.from({ length: 200 }, (_, i) => `Sentence ${i + 1} of the gist.`).join(" "));
    const card = screen.getByRole("dialog", { name: "Privacy Policy" });
    const gist = screen.getByRole("region", { name: "In short" });
    await expect.poll(() => card.scrollHeight > card.clientHeight).toBe(true);
    expect(gist.scrollHeight).toBe(gist.clientHeight);
    expect(gist).not.toHaveAttribute("tabindex");
    expect(card.contains(document.activeElement)).toBe(true);
  });

  it("is the card's whole height when it is short", async () => {
    sheet("In short, version 2.");
    const card = screen.getByRole("dialog", { name: "Privacy Policy" });
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(card.scrollHeight).toBe(card.clientHeight);
  });
});
