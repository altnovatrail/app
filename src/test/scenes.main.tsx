// The page of ios/test/scenes.html on a simulator: the screens of scenes.tsx in the shell's window,
// one after another by a button no picture shows, whose name says the screen and what the system
// keeps of the window now, for ios/App/AppUITests to read.
import "@altnovatrail/canvas";
import "@altnovatrail/skill-map";
import "@altnovatrail/skill-map/week";
import { createRoot } from "react-dom/client";
import { insets, windowHeight } from "../app/view.ts";
import "../theme/theme.css";
import { followKeyboard } from "../shell/keyboard.ts";
import { inLanguage } from "./language.tsx";
import { SCENES } from "./scenes.tsx";

document.documentElement.dataset.shell = "";
followKeyboard();

const names = Object.keys(SCENES);
let at = -1;
const root = createRoot(document.getElementById("root") as HTMLElement);
const button = document.createElement("button");
button.type = "button";
Object.assign(button.style, {
  position: "fixed",
  insetBlockStart: "45%",
  insetInlineStart: "0",
  inlineSize: "44px",
  blockSize: "44px",
  // Over everything of app's: a press on it never lands on a window that stands there.
  zIndex: "2147483647",
  opacity: "0.01",
});
// What is held at the window's right edge: WebKit has left it where the edge was before a turn.
const edge = document.createElement("div");
Object.assign(edge.style, { position: "fixed", insetBlockStart: "0", insetInlineEnd: "0" });

const say = () => {
  const { top, right, foot, left, keys } = insets();
  const seen = window.visualViewport;
  const name = [
    `scene: ${names[at] ?? "none"}`,
    `window ${innerWidth} × ${windowHeight()}`,
    `edge ${Math.round(edge.getBoundingClientRect().right)}`,
    `kept ${top} ${right} ${foot} ${left}`,
    `keys ${keys}`,
    `seen ${Math.round(seen?.height ?? 0)} at ${Math.round(seen?.offsetTop ?? 0)}`,
    `page at ${Math.round(scrollY)}`,
  ].join("; ");
  if (button.ariaLabel !== name) button.ariaLabel = name;
};

button.addEventListener("click", async () => {
  const next = (at + 1) % names.length;
  const scene = await SCENES[names[next] as string]?.();
  at = next;
  root.render(<div key={at}>{inLanguage(scene)}</div>);
  say();
});
document.body.append(button, edge);
say();
setInterval(say, 500);
