// The entry of the app: it renders the start into the root of index.html, then the way in — the
// sign-in, the account and the choice of the learner — once the deployment configuration is read
// and the storage on the device started, and the shell once a learner is chosen. The elements of
// canvas and skill-map register themselves on import, before the first render: React gives an
// element it does not know yet an attribute, not a property.
import "@altnovatrail/canvas";
import "@altnovatrail/skill-map";
import "@altnovatrail/skill-map/week";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AccountGate } from "./account/AccountGate.tsx";
import { App } from "./app/App.tsx";
import { Boot } from "./boot/Boot.tsx";
import { install, note } from "./debug/journal.ts";
import { followKeyboard } from "./shell/keyboard.ts";
import { inShell } from "./shell/shell.ts";
import { browserDevice } from "./storage/browser.ts";

// The app's log begins with the tab, so that an error before the debug mode is known is kept too.
install(window);
note(
  "info",
  "app",
  `Started · ${window.innerWidth} × ${window.innerHeight} @${window.devicePixelRatio}x`,
  `user agent: ${navigator.userAgent}\norigin: ${window.location.origin}`,
);

if (inShell()) {
  // For the styles that hold in the native shell alone.
  document.documentElement.dataset.shell = "";
  followKeyboard();
}

const root = document.getElementById("root");
if (root === null) throw new Error("index.html has no element #root");
createRoot(root).render(
  <StrictMode>
    <Boot
      framed={window.top !== window.self}
      origin={window.location.origin}
      languages={navigator.languages}
      device={browserDevice()}
    >
      <AccountGate>
        <App />
      </AccountGate>
    </Boot>
  </StrictMode>,
);
