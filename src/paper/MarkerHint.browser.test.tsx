// The line marker's pop-over stays open once pressed open: React's development mode mounts it,
// takes it down and mounts it again, and the close of that first showing, which comes after, closes
// nothing. Escape and the close still close it.
import { cleanup, render, screen } from "@testing-library/react";
import { createRef, StrictMode, useState } from "react";
import { afterEach, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../theme/theme.css";
import type { CanvasElement } from "@altnovatrail/spec/canvas";
import { inLanguage } from "../test/language.tsx";
import { MarkerHint } from "./MarkerHint.tsx";

afterEach(cleanup);

/** The pop-over as a screen holds it: shown once the marker is pressed, put away by its close. */
function Host() {
  const [pressed, setPressed] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setPressed(true)}>
        Marker
      </button>
      {pressed ? (
        <MarkerHint
          at={{ x: 200, y: 300, width: 320, height: 44 }}
          sheet={createRef<CanvasElement>()}
          rung={1}
          of={3}
          words="Look at the tens."
          other={false}
          language="en"
          writing={false}
          onMore={() => {}}
          onClose={() => setPressed(false)}
        />
      ) : null}
    </>
  );
}

/** The tasks the browser queued have run: a dialog's close event among them. */
const settled = () => new Promise((done) => setTimeout(done, 100));

it("stays open in React's development mode, and closes by Escape and by its close", async () => {
  render(
    inLanguage(
      <StrictMode>
        <Host />
      </StrictMode>,
    ),
  );
  await userEvent.click(screen.getByRole("button", { name: "Marker" }));
  await settled();
  const hint = screen.getByRole("dialog", { name: "Tutor's hint, hint 1 of 3" });
  expect(hint).toBeVisible();
  expect(screen.getByText("Look at the tens.")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await settled();
  expect(screen.queryByRole("dialog")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Marker" }));
  await settled();
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  await settled();
  expect(screen.queryByRole("dialog")).toBeNull();
});
