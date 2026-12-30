// The page of ios/test/scenes.html on a simulator: the screens of scenes.tsx in the shell's window,
// one after another by a button no picture shows, whose name says the screen and what the system
// keeps of the window now, for ios/App/AppUITests to read.
import "@altnovatrail/canvas";
import "@altnovatrail/skill-map";
import "@altnovatrail/skill-map/week";
import { createRoot } from "react-dom/client";
import { insets } from "../app/view.ts";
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
  insetInlineEnd: "0",
  inlineSize: "44px",
  blockSize: "44px",
  zIndex: "9",
  opacity: "0.01",
});

const say = () => {
  const { top, right, foot, left, keys } = insets();
  const seen = window.visualViewport;
  const name = [
    `scene: ${names[at] ?? "none"}`,
    `window ${innerWidth} × ${innerHeight}`,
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
document.body.append(button);
say();
setInterval(say, 500);
