---
paths:
  - "/src/**"
  - "/scripts/**"
  - "/walk/**"
  - "/mockup/**"
  - "/package.json"
  - "/package-lock.json"
  - "/vite.config.ts"
  - "/vitest.config.ts"
  - "/tsconfig*.json"
  - "/biome.json"
  - "/index.html"
  - "/csp.json"
  - "/licenses.json"
  - "/deployment.*.json"
  - "/NOTICE"
  - "/justfile"
  - "/parts/**"
  - "/ios/**"
  - "/.github/workflows/ios.yml"
  - "/.devcontainer/**"
---

# The code: the web app

The web app is React and TypeScript under `src/`, built by Vite into `build/`, with its scripts under `scripts/` and its tools at the exact versions `package-lock.json` pins. Code comes with its tests: Vitest runs `*.node.test.ts` in Node and `*.browser.test.tsx` in Chromium, WebKit and Firefox through Playwright.

A task that touches the code ends with these green, locally and in CI:

- `just ci`, which runs the five recipes CI runs, one job each:
  - `ci-lint` — Biome, both TypeScript programs, exact versions in `package.json`, and the icons module as `scripts/icons.ts` writes it;
  - `ci-test` — the build, the tests in Node and Chromium with coverage, and the release's archive built twice to the same bytes;
  - `ci-engines` — the tests in WebKit and Firefox, without coverage, the check "TypeScript / engines" beside "TypeScript / test";
  - `ci-vuln` — `npm audit` of what ships;
  - `ci-licenses` — the licenses of the lock file against spec's list and `licenses.json`, `release-verify-npm` of the packages of `@altnovatrail`, `release-verify` of `parts/deployment-2.tar.gz` at `spec_tag`, and `node scripts/notice.ts`;
- `codecov/patch` on the pull request: at least 90% of the changed lines covered;
- where it touches the shell — `ios/`, `src/shell/`, `scripts/shell.ts`, `csp.json` —, the workflow iOS, which runs on a machine with macOS: nothing here builds the app;
- then `/code-review high`, one round.

Which stage of `.devcontainer/Dockerfile` a tool goes into: CI runs `ci-lint`, `ci-vuln` and `ci-licenses`, and the release `release-files`, in `toolchain-core` — Node, just, Go and buf —, and `ci-test` and `ci-engines` in `toolchain`, built over it with the browsers. A tool those four need goes into the core, one only the tests need into `toolchain`.

What moves together:
- `playwright` in `package.json`, the tag and digest of `mcr.microsoft.com/playwright` in `.devcontainer/Dockerfile`, and `PLAYWRIGHT_HEADLESS_SHELL_REVISION`, `PLAYWRIGHT_WEBKIT_REVISION` and `PLAYWRIGHT_FIREFOX_REVISION` beside it, the revisions that version's `browsers.json` names. Until the container is rebuilt with a new revision, the browser tests run locally with that revision downloaded into a temporary folder named by `PLAYWRIGHT_BROWSERS_PATH`;
- a new package or version in the lock file, and `NOTICE`, which `scripts/notice.ts` holds to it and `just pin-notice` writes for the packages of `@altnovatrail`; a package the build ships needs a license compatible with Apache-2.0;
- `@altnovatrail/contracts` and `@altnovatrail/spec`, at the tag of the `spec` submodule, with `@bufbuild/protobuf` at the version the contracts name (`scripts/pins.ts`);
- `@capacitor/core` and `@capacitor/ios`, one version, with `NOTICE`: after a new one, the full pass of the workflow iOS, whose test holds that the bridge answers no frame;
- AppAuth for iOS, by hand, since Dependabot does not see it: its version in `ios/App/App.xcodeproj/project.pbxproj`, its version and revision in `Package.resolved`, read from the tag's commit, and its line in `NOTICE`; then the full pass of the workflow iOS;
- the machines, Xcode's versions and build numbers and the simulators of `.github/workflows/ios.yml`, and `IPHONEOS_DEPLOYMENT_TARGET` of `ios/App/App.xcodeproj/project.pbxproj`;
- a new file under `ios/` and the release: in `ios/App` it goes into the archive of the app for iOS by itself, beside it `scripts/ios-release.test.ts` asks whose it is; and what `scripts/shell.ts` imports with `paths` of `.github/workflows/release.yml`, which the same test compares;
- the app's icon and `draft/mockup/icon/icon.json` of the `spec` submodule: `just ios-icon` copies the chosen pair, and `scripts/ios.test.ts` compares it;
- what stands at an edge of the window, a pop-over's place or a field's — `src/theme/theme.css`, `src/app/view.ts`, `src/shell/keyboard.ts` —, and the pass `screens` of the workflow iOS, whose pictures a person looks at;
- a button, a field or a step the walk of the app for iOS presses, the contracts and the module it solves, and `ios/walk/`: `node ios/walk/browser.ts replay` in both devices, and a new recording where the requests are others;
- the Node.js of `.devcontainer/Dockerfile` and `node-version` of `.github/workflows/ios.yml`, which `scripts/walk.test.ts` compares;
- how a lesson's step is laid — `src/lesson/interactive/`, `src/paper/aside.ts`, the version of `@altnovatrail/canvas` — and `walk/sweep/known.txt`: `just sweep <a worktree of modules>`, by hand, finds nothing new, and what is gone leaves the list by its `--write-known`;
- the words the screens show, in both `src/i18n/ru.ts` and `src/i18n/en.ts`.

A change to what the code does changes the section of `docs/architecture.md` that describes it, and what it decides goes to the decision log.
