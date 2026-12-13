// A module's sheet while it begins stands alone, outside a screen's main, under the cover of the
// task's opening: it fills the window and never runs past it, so the window shows no scroll bar
// while the cover's window stands.
import "../theme/theme.css";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import { inLanguage } from "../test/language.tsx";
import { SheetLoading } from "./PaperScreen.tsx";

afterEach(cleanup);

it.each([
  [1280, 690],
  [390, 844],
  [1194, 280],
])("fills a window of %i × %i and runs past none of its edges", async (width, height) => {
  await page.viewport(width, height);
  const { container } = render(inLanguage(<SheetLoading />));
  const sheet = container.querySelector<HTMLElement>(".nt-task-paper");
  if (sheet === null) throw new Error("no sheet while it begins");
  const box = sheet.getBoundingClientRect();
  expect([box.left, box.top, box.right, box.bottom]).toEqual([0, 0, width, height]);
  const row = sheet.querySelector(".nt-sheet-row")?.getBoundingClientRect();
  expect(row?.bottom).toBeLessThanOrEqual(height);
  const scroller = document.scrollingElement ?? document.documentElement;
  expect(scroller.scrollWidth).toBe(scroller.clientWidth);
  expect(scroller.scrollHeight).toBe(scroller.clientHeight);
});
