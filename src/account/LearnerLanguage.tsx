// The language of a learner's screens: their profile's, which an adult sets in Settings, else the
// device's. Below it every screen speaks it, the page's `lang` is it, and a module's open views are
// asked in it, so that a module's texts come in it where the module has it. A screen of solving — a
// task, a lesson, the camera — keeps the language it opened in: a profile changed meanwhile, in
// another tab or on another device, reaches the learner on the next screen, never under a finger,
// and the requests on the task name the language of the texts on it. A new task or lesson begun on
// the same screen is a next screen: it takes the profile's language anew, `useRenewLanguage`.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { LESSON, PAPER, type Route, TASK } from "../app/router.ts";
import { LanguageProvider, type LanguageState, useLanguage } from "../i18n/LanguageContext.tsx";
import { type Language, learnerLanguage } from "../i18n/language.ts";
import { holdPageLanguage } from "../i18n/page.ts";
import { WORDS } from "../i18n/words.ts";
import { PackagesProvider, useOptionalPackages } from "../packages/PackagesContext.tsx";

/** The screens of solving, which keep the language they opened in. */
const SOLVING: ReadonlySet<string> = new Set([TASK.screen, LESSON.screen, PAPER.screen]);

const RenewContext = createContext<() => void>(() => {});

/**
 * What a screen of solving calls as it begins a new task or lesson: the profile's language, if it
 * changed while the last one was open, comes now. Nothing outside a learner's screens.
 */
export function useRenewLanguage(): () => void {
  return useContext(RenewContext);
}

export function LearnerLanguage({
  profile,
  route,
  children,
}: {
  readonly profile: Pick<Profile, "interfaceLanguage">;
  readonly route: Route;
  readonly children: ReactNode;
}) {
  const device = useLanguage();
  const packages = useOptionalPackages();
  const wanted = learnerLanguage(profile.interfaceLanguage, device.language);
  const [language, setLanguage] = useState(wanted);
  if (language !== wanted && !SOLVING.has(route.screen)) setLanguage(wanted);
  const latest = useRef<Language>(wanted);
  latest.current = wanted;
  const renew = useCallback(() => setLanguage(latest.current), []);
  const state = useMemo<LanguageState>(
    () => ({ language, words: WORDS[language], choose: device.choose }),
    [language, device.choose],
  );
  const spoken = useMemo(
    () =>
      packages === undefined ? undefined : { ...packages, views: packages.views.in(language) },
    [packages, language],
  );
  useEffect(() => holdPageLanguage(language), [language]);
  return (
    <RenewContext.Provider value={renew}>
      <LanguageProvider value={state}>
        {spoken === undefined ? (
          children
        ) : (
          <PackagesProvider value={spoken}>{children}</PackagesProvider>
        )}
      </LanguageProvider>
    </RenewContext.Provider>
  );
}
