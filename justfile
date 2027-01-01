# app's own recipes: the build of the app, and the five checks .github's typescript.yml runs in CI
# with its input engines, one job each, in a new container of a stage of .devcontainer/Dockerfile:
# ci-lint, ci-vuln and ci-licenses in toolchain-core, ci-test and ci-engines in toolchain, with the
# browsers. Each runs as the runner's user, with HOME=/tmp and with CI from the step's
# environment. Of the five only ci-licenses reads spec/: it runs spec's recipes
# licenses-check-repo and release-verify-npm, and the licenses job alone gets the submodule;
# site-check, by hand and not in CI, runs spec's release-verify too. The documents are checked by
# spec's own recipe, just -f spec/justfile docs-check-repo.

set shell := ["bash", "-euo", "pipefail", "-c"]

# The tools are the packages package-lock.json pins, run from where npm ci puts them: nothing is
# fetched on the fly.
bin := "node_modules/.bin"

# The tag of the spec submodule, whose release the file in parts/ comes from: it moves with the
# submodule, by the task that moves to a new tag.
spec_tag := "v0.38.5"

# Run the five checks CI runs, before a pull request.
ci: ci-lint ci-test ci-engines ci-vuln ci-licenses

# Fail on code Biome would format or flag, on a type error in either program — the app sees the
# DOM, the configuration, the scripts and the tests in Node see Node —, on a version in
# package.json that is not exact, and on a module of icons that is not what scripts/icons.ts writes.
ci-lint: _install
    {{ bin }}/biome ci
    {{ bin }}/tsc --noEmit -p tsconfig.app.json
    {{ bin }}/tsc --noEmit -p tsconfig.node.json
    node scripts/versions.ts
    node scripts/icons.ts --check

# The tests in Node and in Chromium, with the coverage report coverage/lcov.info, which the shared
# typescript.yml sends to Codecov; the screens in WebKit and Firefox are ci-engines'. The build
# comes first: typescript.yml runs no build of its own, so a build that fails fails this check.
# Then the release's archive of that build and of a second build of the same tree, in a
# folder of its own: the same bytes, in the layout infra's rollout reads; and the archive of the app
# for iOS, with all its build needs.
ci-test: build
    {{ bin }}/vitest run --coverage --project node --project '*(chromium)'
    again="$(mktemp -d)"; trap 'rm -rf "$again"' EXIT; VITE_APP_VERSION= {{ bin }}/vite build --outDir "$again" --emptyOutDir --logLevel warn && node scripts/release.ts --check "$again"

# The screens in WebKit and Firefox, without the coverage: Vitest's v8 coverage works in Chromium
# alone. typescript.yml runs this as the check "TypeScript / engines", beside ci-test, so that the
# two take their time side by side. No build: no test in a browser reads build/. An engine gets a page
# a core but one, as Vitest gives it, and eight at most: with more, on a large machine, the two engines
# crowd each other and Firefox's clicks outlast their limits.
ci-engines: _install
    cores="$(nproc)"; {{ bin }}/vitest run --project '*(webkit)' --project '*(firefox)' --maxWorkers="$(( cores > 8 ? 8 : cores > 1 ? cores - 1 : 1 ))"

# npm audit reads the lock file and asks the registry, so nothing is installed first. Only what
# ships: the tools of development do not reach a learner.
ci-vuln:
    npm audit --omit=dev --audit-level=high

# The licenses of package-lock.json, against spec's list and the exceptions of licenses.json,
# and the signatures of the packages of @altnovatrail in it; and a
# NOTICE that names every package the build ships, with their own NOTICE files, read from
# node_modules; and the file of spec's release the build and the tests take the part deployment/
# from, which the code reads instead of spec/; the files of widgets' release the comparison with the
# mockup draws a lesson's widget from; and what the export is read by, against spec's part
# export/, which this job's submodule holds.
ci-licenses: _install
    {{ quote(just_executable()) }} -f spec/justfile licenses-check-repo package-lock.json licenses.json
    {{ quote(just_executable()) }} -f spec/justfile release-verify-npm package-lock.json
    {{ quote(just_executable()) }} -f spec/justfile release-verify spec {{ spec_tag }} parts/deployment-2.tar.gz
    for file in html bundle.json handles.json; do {{ quote(just_executable()) }} -f spec/justfile release-verify widgets v0.6.4 "parts/widgets/cards.$file" || exit 1; done
    node scripts/notice.ts
    node scripts/export-part.ts --check

# The pin of a release of spec, canvas or skill-map, which spec's xrepo ship runs by
# .github/pins.json once npm has moved the packages: NOTICE's lines and notices of the packages of
# @altnovatrail written anew by the lock file, nested versions too, and the rest kept; nothing
# written unless the NOTICE passes the check. The tag and the folder of the release's files, which
# the pin gives every recipe, it does not read.
pin-notice tag folder: _install
    node scripts/notice.ts write

# The build of the app into build/; with the version of a release, as v0.1.0, an export of a
# learner's data names it, and without one it says "dev".
build version="": _install
    VITE_APP_VERSION={{ quote(version) }} {{ bin }}/vite build

# The files of a release, for .github's release.yml, which runs this in the stage toolchain-core,
# without the browsers, on the tree of the commit alone — no git, no spec submodule, no token —
# with the version as v0.1.0: the archive of the build, app_<version>.tar.gz, and that of what the
# app for iOS is built from but the site, app-ios_<version>.tar.gz, each with NOTICE and LICENSE at
# its root and checked before it is written, and SHA256SUMS, their sums, by which infra's pins take
# them. The build reads spec's part from parts/, which git holds, and Capacitor's code comes with
# the packages.
release-files version: (_release-version version) (build version)
    rm -rf dist
    node scripts/release.ts {{ quote(version) }}

# A version of a release, vX.Y.Z, checked before anything is built.
_release-version version:
    @node scripts/release.ts --name {{ quote(version) }} > /dev/null

# The web folder of the app for iOS, ios/App/App/public: the build, with a deployment configuration
# beside it and the whole policy in its page, by scripts/shell.ts. Without a file named, one of no
# real service, enough to open the app up to its sign-in. Its path is from the repository's root.
ios-web deployment="ios/deployment.test.json": build
    node scripts/shell.ts build {{ quote(deployment) }} ios/App/App/public

# The icon of the app for iOS, in its catalog of assets: the pair of pictures the mockup's icon.json
# names, taken from the spec submodule; scripts/ios.test.ts holds the copy to it.
ios-icon:
    node scripts/ios-icon.ts

# Screens of app with synthetic data, in ios/scenes/, for the simulators' part "screens".
ios-scenes: _install
    {{ bin }}/vite build --config ios/scenes.config.ts --logLevel warn

# The app for iOS for a simulator, in ios/DerivedData/, on a Mac alone, with Xcode chosen by
# DEVELOPER_DIR or xcode-select: the web folder, then ios/build.sh.
# Settings of the build come after the file, as APP_GOOGLE_CLIENT_ID=… for the sign-in.
ios-build deployment="ios/deployment.test.json" *settings: (ios-web deployment)
    ios/build.sh {{ settings }}

# The tests of the app for iOS on a simulator, on a Mac alone, once ios-build has built it, e.g.
# just ios-test "iPhone 18 Pro" 27.2 full; ios/test.sh says what short, full, screens and walk
# are; screens takes ios-scenes first, and walk an app built with ios/walk/deployment.json.
ios-test device os part="short":
    ios/test.sh {{ quote(device) }} {{ quote(os) }} {{ quote(part) }}

# The development server, on 127.0.0.1, with canvas from npm whatever the shell has set.
dev: _install
    env -u NOVATRAIL_CANVAS {{ bin }}/vite

# The development server with a working copy of canvas, built into its lib/, in place of the
# package from npm; package.json and the lock file stay as they are.
# The folder is taken from where the command is typed.
dev-canvas folder: _install
    NOVATRAIL_CANVAS={{ quote(join(invocation_directory(), folder)) }} {{ bin }}/vite

# The build, served as the hosting would serve it.
preview: build
    {{ bin }}/vite preview

# Check a deployed site against the release of app it serves: the archive and its signature
# from the release, the archive accepted by spec's release-verify, then scripts/site.ts — every file
# of the build at its path, /deployment.json as app reads it, the headers, and the page in
# Chromium, WebKit and Firefox up to the sign-in window, which it closes with nobody signed in.
# For the platform: just site-check https://novatrail.web.app <the release in infra's list>.
site-check origin version: _install (_release-version version)
    #!/usr/bin/env bash
    set -euo pipefail
    name="$(node scripts/release.ts --name {{ quote(version) }})"
    work="$(mktemp -d)"
    trap 'rm -rf "$work"' EXIT
    for file in "$name" "$name.sigstore.json"; do
        curl -fsSL --proto '=https' -o "$work/$file" "https://github.com/altnovatrail/app/releases/download/{{ version }}/$file"
    done
    {{ quote(just_executable()) }} -f spec/justfile release-verify app {{ quote(version) }} "$work/$name"
    node scripts/site.ts {{ quote(origin) }} "$work/$name"

# The path a learner walks in a browser, without the author: walk/path.test.ts on the development
# server, against the api of api's just dev-app at http://api:8080, signed in by its development
# token, in each engine named — all three unless given, e.g. just walk webkit. Beside another
# server of the container, NOVATRAIL_PORT names a port of its own, which deployment.local.json then
# names too, and its next one the widgets'; NOVATRAIL_API and NOVATRAIL_TOKEN_FILE name another api
# and its token. Not in CI: it needs api's container. Its AI calls go to api's stub and spend the
# quota of the day of dev-app's profile.
walk *engines="chromium webkit firefox": _install
    #!/usr/bin/env bash
    set -euo pipefail
    token="${NOVATRAIL_TOKEN_FILE:-/home/vscode/.novatrail-token/custom-token}"
    if [[ ! -s "$token" ]]; then
        echo "walk: no development token in $token: run just dev-app in api's container" >&2
        exit 1
    fi
    NOVATRAIL_WALK_ENGINES={{ quote(engines) }} {{ bin }}/vitest run --config walk/vitest.config.ts

# Every step of the lessons of the modules given, played in Chromium on a page built from app's own
# player, in English and Russian, on a phone and two iPads: what the card hides and how often it moves at
# Next, held to walk/sweep/known.txt, so that only what is new fails. A module is its folder, its
# package as module-kit builds it, or a worktree of modules, all of its lessons then, each folder taken
# from where the command is typed. One lesson takes under a minute, and twice that where something is
# new: just sweep --lesson motion ../modules/modules/olympiad-tasks-3. --shots keeps a picture of each
# moment in walk/sweep/out/, --write-known writes the list anew, and NOVATRAIL_CANVAS names a working
# copy of canvas, built. Not in CI: the modules are another repository's.
[no-cd]
[positional-arguments]
sweep *args: _install
    node {{ quote(join(justfile_directory(), "walk/sweep/run.ts")) }} "$@"

# The comparison with the interface mockup: mockup/vitest.config.ts in Chromium, WebKit and
# Firefox — every state of the mockup's first slice, on the iPad and the phone, against the other
# engines, and app's screens against their states, region by region —, with the snapshots and the
# reports in mockup/out/, which it empties first. It opens the mockup of the spec folder given:
# spec/, the submodule, unless a clone of a newer spec is named, e.g. just mockup-compare /tmp/spec.
# A part named after it runs alone, into a folder of its own, mockup/out/<part>/, the only one it
# empties, so that parts run side by side: chromium, webkit or firefox, the screens in that engine,
# or engines, the mockup's states across the three. CI runs each part as a job of ci.yml,
# Mockup / <part>, the one job with the submodule beside the licenses'.
mockup-compare spec="spec" part="": _install
    #!/usr/bin/env bash
    set -euo pipefail
    part={{ quote(part) }}
    case "$part" in
        "") only=() ;;
        chromium | webkit | firefox) only=(--project "mockup ($part)") ;;
        engines) only=(--project "mockup engines") ;;
        *)
            echo "mockup-compare: no part \"$part\": chromium, webkit, firefox or engines" >&2
            exit 1
            ;;
    esac
    rm -rf "mockup/out/$part"
    NOVATRAIL_MOCKUP_SPEC={{ quote(spec) }} NOVATRAIL_MOCKUP_PART="$part" \
        {{ bin }}/vitest run --config mockup/vitest.config.ts "${only[@]}"

# Write src/app/icons.ts again from the set of icons package-lock.json pins.
icons: _install
    node scripts/icons.ts

# Format and fix what Biome can.
fmt: _install
    {{ bin }}/biome check --write

# npm ci when package.json or the lock file changed since the last one: in CI each job starts from
# a fresh checkout, so it always installs.
[private]
_install:
    #!/usr/bin/env bash
    set -euo pipefail
    stamp=node_modules/.installed-from
    wanted="$(sha256sum package.json package-lock.json)"
    if [[ ! -f "$stamp" || "$(cat "$stamp")" != "$wanted" ]]; then
        npm ci --ignore-scripts --no-audit --no-fund
        printf '%s\n' "$wanted" > "$stamp"
    fi
