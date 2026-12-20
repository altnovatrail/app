import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Api } from "../api/client.ts";
import { HOME, LESSON, PAPER, type Route, TASK } from "../app/router.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import type { Language } from "../i18n/language.ts";
import { holdPageLanguage, setDeviceLanguage } from "../i18n/page.ts";
import type { PackageChecks } from "../packages/checks.ts";
import type { DeviceFiles } from "../packages/files.ts";
import {
  type Packages,
  PackagesProvider,
  useOptionalPackages,
} from "../packages/PackagesContext.tsx";
import { OpenViews } from "../packages/views.ts";
import { memoryDevice } from "../test/device.ts";
import { inLanguage } from "../test/language.tsx";
import { LearnerLanguage, useRenewLanguage } from "./LearnerLanguage.tsx";

/** What a screen below speaks: its words' language, and the language its views are asked in. */
function Probe() {
  const { language, words } = useLanguage();
  const packages = useOptionalPackages();
  return (
    <p data-testid="probe">
      {language} {words.text("subjects.about-translations")} {packages?.views.language ?? "none"}
    </p>
  );
}

function packagesOf(): Packages {
  return {
    views: new OpenViews({ api: {} as Api, device: memoryDevice().device, stale: () => {} }),
    files: {} as DeviceFiles,
    checks: {} as PackageChecks,
  };
}

function shown(
  tag: string | undefined,
  route: Route,
  device: Language = "en",
  packages?: Packages,
) {
  const tree = (
    <LearnerLanguage profile={{ interfaceLanguage: tag }} route={route}>
      <Probe />
    </LearnerLanguage>
  );
  return inLanguage(
    packages === undefined ? tree : <PackagesProvider value={packages}>{tree}</PackagesProvider>,
    device,
  );
}

const probe = () => screen.getByTestId("probe").textContent;

/** A new task begun on the screen of solving. */
function Renew() {
  const renew = useRenewLanguage();
  return (
    <button type="button" onClick={renew}>
      Next task
    </button>
  );
}

describe("the language of a learner's screens", () => {
  it("is the profile's, as the build finds it, else the device's, and the views are asked in it", () => {
    const packages = packagesOf();
    const view = render(shown("ru-RU", HOME, "en", packages));
    expect(probe()).toBe("ru Переводы ru");
    view.rerender(shown("kk", HOME, "ru", packages));
    expect(probe()).toBe("ru Переводы ru");
    view.rerender(shown(undefined, HOME, "en", packages));
    expect(probe()).toBe("en Translations en");
    view.unmount();
    // With no packages above it, it gives none.
    render(shown("ru", HOME));
    expect(probe()).toBe("ru Переводы none");
  });

  it("holds on a screen of solving, and the next screen takes the new one", () => {
    for (const solving of [TASK, LESSON, PAPER]) {
      const view = render(shown("en", solving));
      view.rerender(shown("ru", solving));
      expect(probe()).toBe("en Translations none");
      view.rerender(shown("ru", HOME));
      expect(probe()).toBe("ru Переводы none");
      view.unmount();
    }
  });

  it("takes the profile's language anew on a solving screen as a new task begins there", () => {
    const tree = (tag: string) =>
      inLanguage(
        <LearnerLanguage profile={{ interfaceLanguage: tag }} route={TASK}>
          <Probe />
          <Renew />
        </LearnerLanguage>,
      );
    const view = render(tree("en"));
    view.rerender(tree("ru"));
    expect(probe()).toBe("en Translations none");
    fireEvent.click(screen.getByRole("button", { name: "Next task" }));
    expect(probe()).toBe("ru Переводы none");
    // Outside a learner's screens it does nothing.
    view.unmount();
    render(inLanguage(<Renew />));
    fireEvent.click(screen.getByRole("button", { name: "Next task" }));
  });

  it("sets the page's lang while it is open, and gives the device's back as it closes", () => {
    setDeviceLanguage("en");
    expect(document.documentElement.lang).toBe("en");
    const view = render(shown("ru", HOME));
    expect(document.documentElement.lang).toBe("ru");
    view.rerender(shown("en", HOME));
    expect(document.documentElement.lang).toBe("en");
    view.rerender(shown("ru", HOME));
    expect(document.documentElement.lang).toBe("ru");
    view.unmount();
    expect(document.documentElement.lang).toBe("en");
    setDeviceLanguage("ru");
    expect(document.documentElement.lang).toBe("ru");
    // The last held speaks; a hold let go twice lets go once.
    const first = holdPageLanguage("en");
    const second = holdPageLanguage("ru");
    first();
    first();
    expect(document.documentElement.lang).toBe("ru");
    second();
    expect(document.documentElement.lang).toBe("ru");
    setDeviceLanguage("en");
    expect(document.documentElement.lang).toBe("en");
  });
});
