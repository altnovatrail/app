// The choice of the learner in the browser: each profile by its avatar — the one
// of its code, or the set's own for none and for a code this build does not know — and its
// pseudonym, whose profile it is its description; the owner's card locked while the account holds
// a child; "Add a learner" with who it is for, and in its place at three children the count; a
// deactivated child's card muted, locked unless its teen agreed themselves, with "Open".
import {
  ConsentGiver,
  ConsentNeed,
  type Profile,
  ProfileSchema,
} from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { inLanguage } from "../test/language.tsx";
import "../theme/theme.css";
import { ChooseScreen } from "./ChooseScreen.tsx";

const PROFILES: readonly Profile[] = [
  create(ProfileSchema, { profileId: "p1", owner: true, pseudonym: "Sam", avatar: "moon" }),
  create(ProfileSchema, { profileId: "p2", pseudonym: "Kit" }),
  create(ProfileSchema, { profileId: "p3", pseudonym: "Ash", avatar: "comet" }),
];

afterEach(async () => {
  await page.viewport(414, 896);
});

describe("the choice of the learner", () => {
  it("shows each profile by its avatar and pseudonym, the owner's first, and Add a learner", async () => {
    await page.viewport(1194, 834);
    const onChoose = vi.fn();
    const onAdd = vi.fn();
    render(
      inLanguage(
        <ChooseScreen
          profiles={[PROFILES[1] as Profile, PROFILES[0] as Profile, PROFILES[2] as Profile]}
          first={false}
          onChoose={onChoose}
          onAdd={onAdd}
          onSignOut={() => {}}
        />,
      ),
    );
    const shown = [...document.querySelectorAll(".nt-learners .nt-avatar")].map((avatar) =>
      avatar.getAttribute("data-avatar"),
    );
    expect(shown).toEqual(["moon", "peak", "peak", null]);
    const sam = screen.getByRole("button", { name: "Sam" });
    expect(sam).toHaveAccessibleDescription("You · grown-up · Opens with the PIN");
    expect(document.querySelectorAll(".nt-learner-lock")).toHaveLength(1);
    expect(
      screen.getByText(
        "Choose a profile. Yours opens with the PIN while children learn on this device",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kit" })).toHaveAccessibleDescription("Learner");
    const add = screen.getByRole("button", { name: "Add a learner" });
    expect(add).toHaveAccessibleDescription("A child or a teen");
    // Four cards are narrower than three, from 600 CSS px.
    expect(add.closest("li")?.getBoundingClientRect().width).toBe(250);
    // The line why is read, not dimmed with the button: white at 0.9 on the card's glass.
    const why = getComputedStyle(document.querySelector(".nt-learner-add p") as Element);
    expect([why.opacity, why.color]).toEqual(["1", "rgba(255, 255, 255, 0.9)"]);
    // "Start" is the card's look, not a button of its own.
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    expect(document.querySelectorAll(".nt-learner-start")).toHaveLength(3);
    await userEvent.click(sam);
    expect(onChoose).toHaveBeenCalledWith(PROFILES[0]);
    await userEvent.click(add);
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it("opens the owner's profile with no lock while the account has no child", () => {
    render(
      inLanguage(
        <ChooseScreen
          profiles={[PROFILES[0] as Profile]}
          first={false}
          onChoose={() => {}}
          onAdd={() => {}}
          onSignOut={() => {}}
        />,
      ),
    );
    expect(screen.getByRole("button", { name: "Sam" })).toHaveAccessibleDescription(
      "You · grown-up",
    );
    expect(document.querySelector(".nt-learner-lock")).toBeNull();
    expect(screen.getByText("Choose a profile")).toBeTruthy();
  });

  it("shows the count in place of Add a learner at three places, a consent with no profile among them", () => {
    const teen = create(ProfileSchema, {
      profileId: "p4",
      pseudonym: "Pebble",
      consent: { need: ConsentNeed.OWN },
    });
    render(
      inLanguage(
        <ChooseScreen
          profiles={[...PROFILES, teen]}
          first={false}
          onChoose={() => {}}
          onAdd={() => {}}
          onSignOut={() => {}}
        />,
      ),
    );
    expect(screen.queryByRole("button", { name: "Add a learner" })).toBeNull();
    expect(
      screen.getByText("3 of 3 children. To add another, delete a profile in Settings"),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pebble" })).toHaveAccessibleDescription(
      "Waits for their own consent",
    );
  });

  it("mutes a deactivated child's card, locked, a teen's who agreed themselves too, and opens it", async () => {
    const off = { deactivatedAt: timestampFromDate(new Date(2026, 11, 17, 12)) };
    const comet = create(ProfileSchema, { profileId: "p2", pseudonym: "Comet", deactivation: off });
    const pebble = create(ProfileSchema, {
      profileId: "p4",
      pseudonym: "Pebble",
      consent: { giver: ConsentGiver.LEARNER, need: ConsentNeed.NONE },
      deactivation: off,
    });
    const onChoose = vi.fn();
    render(
      inLanguage(
        <ChooseScreen
          profiles={[PROFILES[0] ?? comet, comet, pebble]}
          first={false}
          onChoose={onChoose}
          onAdd={() => {}}
          onSignOut={() => {}}
        />,
      ),
    );
    const card = screen.getByRole("button", { name: "Comet" });
    expect(card).toHaveAccessibleDescription("Deactivated · Opens with the PIN");
    expect(screen.getByRole("button", { name: "Pebble" })).toHaveAccessibleDescription(
      "Deactivated · Opens with the PIN",
    );
    const item = card.closest("li") as HTMLElement;
    expect(item).toHaveAttribute("data-off", "true");
    expect(item.querySelector(".nt-learner-start")).toHaveTextContent("Open");
    expect(item.querySelector(".nt-learner-lock")).not.toBeNull();
    // Muted: the card's edge dashed.
    expect(getComputedStyle(item).borderStyle).toBe("dashed");
    await userEvent.click(card);
    expect(onChoose).toHaveBeenCalledWith(comet);
  });
});
