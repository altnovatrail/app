#!/usr/bin/env bash
# The tests of the app for iOS on one simulator, once ios/build.sh has built it:
# ios/test.sh "<device>" <iOS> [short|full|screens|walk], as ios/test.sh "iPhone 18 Pro" 27.2. short, the
# word by default, opens the app up to the sign-in, built with no client of Google's and with one no Google
# knows, whose window is closed at the system's question; full also signs in with stand-ins for
# Google and the sign-in service, lays work in the app's storage and erases the storage under it,
# picks a photo, opens the window "Share", the app's page of Settings and links, asks for the voices
# and for the microphone, meets a service that this build is too old for, opens the app without its /deployment.json, and with a page that tries
# the bridge to the system from frames. Each is made of the built app itself, signed anew, so what
# is tested has no switch for a test in it.
#
# screens takes pictures for a person to look at: the launch in the light and in the dark, then the
# screens of ios/scenes/ — written by `just ios-scenes` — up and on the side, with the keyboard up,
# and on an iPad in a window of its own. A simulator the machine does not have by itself is made.
#
# walk goes through the whole app as a person would, ios/walk/, by the recorded answers of api, in the
# languages WALK_LANGUAGES names, en,ru by default, for as many minutes from the script's start as
# WALK_MINUTES says, 60 by default. Its app is built with ios/walk/deployment.json, and it needs
# Node.js. What was walked and what is to be looked at is in walk.txt. On a machine of GitHub's it
# begins once the machine is calm, or after a quarter of an hour, and a simulator stuck on the way is
# erased, and the walk begins anew, once; what it had come to is in the files with -stuck in their
# names. ps.log has the machine's load and its busiest programs every half a minute, and sample-*.txt
# what the app's threads did while a press waited for it.
# The pictures and the logs go to ios/out/<device>-<iOS>/.
set -euo pipefail
cd "$(dirname "$0")"
device="${1:?the name of a device}" os="${2:?the version of iOS}" part="${3:-short}"
case "$part" in
    short | full) ;;
    screens) [[ -f scenes/scenes.html ]] || { echo "ios/test.sh: no ios/scenes: just ios-scenes" >&2; exit 1; } ;;
    walk) command -v node > /dev/null || { echo "ios/test.sh: the walk needs Node.js" >&2; exit 1; } ;;
    *) echo "ios/test.sh: short, full, screens or walk, not $part" >&2; exit 2 ;;
esac
app="$PWD/DerivedData/Build/Products/Debug-iphonesimulator/App.app"
[[ -d "$app" ]] || { echo "ios/test.sh: no app is built: ios/build.sh" >&2; exit 1; }

udid="$(xcrun simctl list devices available -j | jq -r --arg name "$device" --arg os "iOS-${os//./-}" \
    '[.devices | to_entries[] | select(.key | endswith($os)) | .value[] | select(.name == $name) | .udid][0] // empty')"
if [[ -z "$udid" && "$part" == screens ]]; then
    kind="$(xcrun simctl list devicetypes -j | jq -r --arg name "$device" \
        '[.devicetypes[] | select(.name == $name) | .identifier][0] // empty')"
    [[ -z "$kind" ]] || udid="$(xcrun simctl create "$device" "$kind" "com.apple.CoreSimulator.SimRuntime.iOS-${os//./-}")"
fi
if [[ -z "$udid" ]]; then
    echo "ios/test.sh: no simulator \"$device\" with iOS $os" >&2
    xcrun simctl list devices available >&2
    exit 1
fi
out="$PWD/out/${device// /-}-$os"
rm -rf "$out" && mkdir -p "$out"
say() { echo "$(date +%T) load $(sysctl -n vm.loadavg) $*" | tee -a "$out/run.log"; }

kept="$(mktemp -d)"
certs="" walk="" watch=""
cp -R "$app" "$kept/App.app"
# A simulator that ran before this one started keeps running.
booted=no
finish() {
    [[ -z "$walk" ]] || kill "$walk" 2> /dev/null || true
    [[ -z "$watch" ]] || kill "$watch" 2> /dev/null || true
    [[ -z "$certs" ]] || rm -rf "$certs"
    rm -rf "$app" && cp -R "$kept/App.app" "$app" && rm -rf "$kept"
    [[ "$booted" == no ]] || xcrun simctl shutdown "$udid" || true
}
trap finish EXIT

failed=0
# The reasons for the camera and the microphone in the app as built: without one there the system
# gives neither, in one language alone it asks a Russian reader in English.
for asked in Camera Microphone; do
    for language in en ru; do
        if ! said="$(plutil -extract "NS${asked}UsageDescription" raw "$app/$language.lproj/InfoPlist.strings")"; then
            failed=1
            said="NONE"
        fi
        say "$asked, the reason, $language: $said"
    done
done
# What the app tells Apple about data: App Store Connect reads it in the built app alone.
if ! said="$(plutil -extract NSPrivacyTracking raw "$app/PrivacyInfo.xcprivacy")"; then
    failed=1
    said="NONE"
fi
say "The privacy manifest, tracking: $said"
run() { # run <test>: its log in the file of its name
    TEST_RUNNER_SHOTS="$out" xcodebuild test-without-building -onlyUsePackageVersionsFromResolvedFile -project App/App.xcodeproj -scheme App \
        -derivedDataPath DerivedData -destination "id=$udid" -destination-timeout 600 \
        -parallel-testing-enabled NO -only-testing:"AppUITests/ShellTests/$1" > "$out/$1.log" 2>&1
}
# The line of a test's first launch: a launch later in it, or the app gone in the middle, is a failure.
opens="$(grep -n 'app\.launch()' App/AppUITests/ShellTests.swift | head -1 | cut -d: -f1)"
not_launched() { # not_launched <log>
    grep -q "Timed out while launching application" "$1" \
        || grep -qE "ShellTests\.swift:$opens: error: .* does not have a process ID" "$1"
}
check() { # check <test>: one test on the app as it lies now
    say "$1"
    # On an overloaded machine Xcode may give up on the launch itself: nothing of the app was tested
    # then, so the test runs once more. Any other failure stands.
    if run "$1" || { not_launched "$out/$1.log" \
        && mv "$out/$1.log" "$out/$1-not-launched.log" && say "$1 not launched, once more" && run "$1"; }; then
        say "$1 passed"
    else
        failed=1
        say "$1 FAILED"
        grep -E "error:" "$out/$1.log" | sort -u | head -20 >&2 || tail -20 "$out/$1.log" >&2
    fi
}

say "boot"
if xcrun simctl boot "$udid" 2> "$out/boot.log"; then booted=yes; fi
xcrun simctl bootstatus "$udid" -b > /dev/null
client() { # client <ID>: Google's client in the app's Info.plist, as APP_GOOGLE_CLIENT_ID sets it
    plutil -replace GoogleClientID -string "$1" "$app/Info.plist"
}
sign() { codesign --force --sign - "$app" 2>> "$out/run.log"; }
start() { # start <page>: the app opens this page of its web folder in place of its own
    jq --arg page "$1" '.server.appStartPath = $page' "$kept/App.app/capacitor.config.json" > "$app/capacitor.config.json"
}
script() { # script <file of ios/…>: the page as it was built, with scripts before app's own
    local file tags=""
    for file in "$@"; do
        cp "$file" "$app/public/"
        tags+="<script src=\"${file##*/}\"></script>"
    done
    sed "s|</head>|$tags</head>|" "$kept/App.app/public/index.html" > "$app/public/index.html"
    sign
}
if [[ "$part" == screens ]]; then
    bundle="$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")"
    # The app as it was built, on its own page: from the launch screen to the first screen, and no
    # blank between the two.
    client ""
    sign
    xcrun simctl install "$udid" "$app"
    for look in dark light; do
        xcrun simctl ui "$udid" appearance "$look"
        sleep 3
        xcrun simctl launch "$udid" "$bundle" > /dev/null
        for moment in 1 2 3 4 5 6; do
            sleep 1
            xcrun simctl io "$udid" screenshot "$out/launch-$look-$moment.png" 2>> "$out/run.log"
        done
        xcrun simctl terminate "$udid" "$bundle" || true
    done
    cp -R scenes/. "$app/public/"
    start scenes.html
    sign
    # The keyboard of the machine takes the place of the one on the screen; a person's own Mac is left
    # as it is set.
    [[ -z "${CI:-}" ]] || defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
    # The keyboard's own word about its gestures would stand over its keys.
    xcrun simctl spawn "$udid" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true
    check testScreens
    [[ "$device" != iPad* ]] || check testWindow
    exit "$failed"
fi
# Whether SpringBoard alone, the simulator's own screen, kept XCTest waiting in the last presses of the
# walk: an app that never goes still is a failure of the app.
stuck_by_itself() {
    [[ "$(grep -B1 'notification not received' "$out/testWalk.log" | grep -o 'Wait for [^ ]*' | tail -4 | sort -u)" \
        == "Wait for com.apple.springboard" ]]
}
# The simulator studies each photo laid into its library, for minutes and on two cores, some minutes
# after it was laid, when the walk is on its way: requests are then not answered in the app's 30 s.
unstudied() { # unstudied: the simulator's study of photos off, by whichever domain its launchd has it in
    [[ -n "${CI:-}" ]] || return 0
    local domain study=com.apple.mediaanalysisd
    for domain in system "user/$(id -u)"; do
        xcrun simctl spawn "$udid" launchctl disable "$domain/$study" >> "$out/run.log" 2>&1 || true
        xcrun simctl spawn "$udid" launchctl bootout "$domain/$study" >> "$out/run.log" 2>&1 || true
    done
}
# launchctl lists a service put off as well as one that runs, so the programs seen are asked instead.
studied() { # studied: what the study of photos took of the processor in the walk, the simulator's and the machine's own
    awk '$NF ~ /mediaanalysisd/ && NF == 5 {
        split($2, t, ":"); whose = $4 == 1 ? "machine" : "simulator"
        key = whose SUBSEP $3; now = t[1] * 60 + t[2]
        if (now > took[key]) { sum[whose] += now - took[key]; took[key] = now }
    } END { printf "the study of photos took %.0f s of the processor in the simulator, %.0f s on the machine\n", sum["simulator"], sum["machine"] }' "$out/ps.log"
}
ready() { # ready: what the walk needs laid into the simulator
    unstudied
    xcrun simctl keychain "$udid" add-root-cert "$certs/root.crt"
    xcrun simctl addmedia "$udid" walk/photo.png
    [[ -z "${CI:-}" ]] || defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
    xcrun simctl spawn "$udid" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true
}
busy() { # busy: the load and the busiest programs, with those of speech and of the study of photos wherever they stand, until it is killed
    while true; do
        echo "$(date +%T) load $(sysctl -n vm.loadavg)"
        # Each column by itself: ps on macOS takes all after the first "=" for a heading. The parent
        # tells a simulator's program, a child of its launchd_sim, from the machine's own.
        ps -Acr -o pcpu= -o time= -o pid= -o ppid= -o comm= | awk 'NR <= 5 || tolower($0) ~ /speech|voice|tts|siri|mediaanalysis|launchd_sim/' || true
        sleep 30
    done
}
calm() { # calm: until the new simulator has done its own first work; its load stops an app for minutes
    [[ -n "${CI:-}" ]] || return 0
    local load low=0 n
    for ((n = 0; n < 45; n++)); do
        load="$(sysctl -n vm.loadavg | awk '{ print int($2) }')"
        low=$((load < 120 ? low + 1 : 0))
        # Twice in a row: the load of a simulator just started is still on its way up.
        [[ "$low" -lt 2 ]] || { say "the machine is calm"; return 0; }
        sleep 20
    done
    say "THE MACHINE IS NOT CALM, the walk begins all the same"
}
walked() { # walked: the whole walk on the simulator as it stands; its word is walk/machine.ts's code
    local code=0
    node walk/machine.ts "$certs" "$out" "${WALK_LANGUAGES:-en,ru}" "$((${WALK_MINUTES:-60} - SECONDS / 60))" > "$out/walk.log" 2>&1 &
    walk=$!
    check testWalk
    # It ends by itself a moment after the hand is told to. If the hand is gone nobody comes to it, and
    # the test may have passed all the same: an exception of XCTest's own ends it with no failure.
    for _ in {1..20}; do
        kill -0 "$walk" 2> /dev/null || break
        sleep 1
    done
    if kill "$walk" 2> /dev/null; then say "THE HAND IS GONE: testWalk ended before the walk"; fi
    wait "$walk" || code=$?
    walk=""
    tail -200 "$out/walk.log"
    return "$code"
}
if [[ "$part" == walk ]]; then
    certs="$(mktemp -d)"
    walk/cert.sh "$certs"
    client 000000000000-synthetic.apps.googleusercontent.com
    script test/signin.js walk/page.js
    busy > "$out/ps.log" 2>&1 &
    watch=$!
    ready
    calm
    before="$failed" code=0
    walked || code=$?
    if [[ "$code" == 3 ]] && stuck_by_itself; then
        say "THE SIMULATOR IS STUCK, not the app: SpringBoard never goes still, and each press waits a minute for it"
        if [[ -n "${CI:-}" ]]; then
            for file in testWalk.log walk.log walk.txt; do
                mv "$out/$file" "$out/${file%.*}-stuck.${file##*.}"
            done
            say "erased, the walk once more"
            xcrun simctl shutdown "$udid"
            xcrun simctl erase "$udid"
            xcrun simctl boot "$udid"
            xcrun simctl bootstatus "$udid" -b > /dev/null
            ready
            calm
            failed="$before" code=0
            walked || code=$?
        fi
    fi
    [[ "$code" == 0 ]] || failed=1
    say "$(studied)"
    exit "$failed"
fi
client ""
sign
check testNoClient
client 000000000000-synthetic.apps.googleusercontent.com
sign
check testAsks
if [[ "$part" == full ]]; then
    script test/work.js
    check testKeepsWork
    script test/hand.js
    check testPhoto
    check testShares
    check testLeaves
    check testListens
    script test/signin.js
    check testSignsIn
    script test/signin.js test/old.js
    check testOld
    cp "$kept/App.app/public/index.html" "$app/public/index.html"
    rm "$app/public/deployment.json" "$app/public/signin.js" "$app/public/old.js" "$app/public/work.js" "$app/public/hand.js"
    sign
    check testNotSetUp
    cp test/bridge.html test/frame.html "$app/public/"
    start bridge.html
    sign
    check testBridge
fi
exit "$failed"
