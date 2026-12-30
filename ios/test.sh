#!/usr/bin/env bash
# The tests of the app for iOS on one simulator, once ios/build.sh has built it:
# ios/test.sh "<device>" <iOS> [short|full|screens], as ios/test.sh "iPhone 18 Pro" 27.2. short, the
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
# The pictures and the logs go to ios/out/<device>-<iOS>/.
set -euo pipefail
cd "$(dirname "$0")"
device="${1:?the name of a device}" os="${2:?the version of iOS}" part="${3:-short}"
case "$part" in
    short | full) ;;
    screens) [[ -f scenes/scenes.html ]] || { echo "ios/test.sh: no ios/scenes: just ios-scenes" >&2; exit 1; } ;;
    *) echo "ios/test.sh: short, full or screens, not $part" >&2; exit 2 ;;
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
cp -R "$app" "$kept/App.app"
# A simulator that ran before this one started keeps running.
booted=no
finish() {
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
if [[ "$part" == screens ]]; then
    cp -R scenes/. "$app/public/"
    start scenes.html
    sign
    bundle="$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")"
    xcrun simctl install "$udid" "$app"
    # The page of the scenes opens on none, which tells the app nothing of its ground: what the launch
    # leaves on the screen stays there for the seconds the app waits for that word.
    for look in dark light; do
        xcrun simctl ui "$udid" appearance "$look"
        sleep 3
        xcrun simctl launch "$udid" "$bundle" > /dev/null
        for moment in 1 2 3 4; do
            sleep 1
            xcrun simctl io "$udid" screenshot "$out/launch-$look-$moment.png" 2>> "$out/run.log"
        done
        xcrun simctl terminate "$udid" "$bundle" || true
    done
    # The keyboard of the machine takes the place of the one on the screen; a person's own Mac is left
    # as it is set.
    [[ -z "${CI:-}" ]] || defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
    # The keyboard's own word about its gestures would stand over its keys.
    xcrun simctl spawn "$udid" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true
    check testScreens
    [[ "$device" != iPad* ]] || check testWindow
    exit "$failed"
fi
client ""
sign
check testNoClient
client 000000000000-synthetic.apps.googleusercontent.com
sign
check testAsks
if [[ "$part" == full ]]; then
    script() { # script <file…>: the page as it was built, with scripts of the tests before app's own
        local file tags=""
        for file in "$@"; do
            cp "test/$file" "$app/public/"
            tags+="<script src=\"$file\"></script>"
        done
        sed "s|</head>|$tags</head>|" "$kept/App.app/public/index.html" > "$app/public/index.html"
        sign
    }
    script work.js
    check testKeepsWork
    script hand.js
    check testPhoto
    check testShares
    check testLeaves
    check testListens
    script signin.js
    check testSignsIn
    script signin.js old.js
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
