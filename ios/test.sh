#!/usr/bin/env bash
# The tests of the app for iOS on one simulator, once ios/build.sh has built it:
# ios/test.sh "<device>" <iOS> [short|full], as ios/test.sh "iPhone 18 Pro" 27.2. short, the word by
# default, opens the app up to the sign-in, built with no client of Google's and with one no Google
# knows, whose window is closed at the system's question; full also signs in with stand-ins for
# Google and the sign-in service, lays work in the app's storage and erases the storage under it,
# picks a photo, opens the window "Share", the app's page of Settings and links, asks for the voices
# and for the microphone, meets a service that this build is too old for, opens the app without its /deployment.json, and with a page that tries
# the bridge to the system from frames. Each is made of the built app itself, signed anew, so what
# is tested has no switch for a test in it.
# The pictures and the logs go to ios/out/<device>-<iOS>/.
set -euo pipefail
cd "$(dirname "$0")"
device="${1:?the name of a device}" os="${2:?the version of iOS}" part="${3:-short}"
[[ "$part" == short || "$part" == full ]] || { echo "ios/test.sh: short or full, not $part" >&2; exit 2; }
app="$PWD/DerivedData/Build/Products/Debug-iphonesimulator/App.app"
[[ -d "$app" ]] || { echo "ios/test.sh: no app is built: ios/build.sh" >&2; exit 1; }

udid="$(xcrun simctl list devices available -j | jq -r --arg name "$device" --arg os "iOS-${os//./-}" \
    '[.devices | to_entries[] | select(.key | endswith($os)) | .value[] | select(.name == $name) | .udid][0] // empty')"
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
run() { # run <test>: its log in the file of its name
    TEST_RUNNER_SHOTS="$out" xcodebuild test-without-building -onlyUsePackageVersionsFromResolvedFile -project App/App.xcodeproj -scheme App \
        -derivedDataPath DerivedData -destination "id=$udid" -destination-timeout 600 \
        -parallel-testing-enabled NO -only-testing:"AppUITests/ShellTests/$1" > "$out/$1.log" 2>&1
}
check() { # check <test>: one test on the app as it lies now
    say "$1"
    # On an overloaded machine Xcode may give up on the launch itself: nothing of the app was tested
    # then, so the test runs once more. Any other failure stands.
    if run "$1" || { grep -q "Timed out while launching application" "$out/$1.log" \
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
    jq '.server.appStartPath = "bridge.html"' "$kept/App.app/capacitor.config.json" > "$app/capacitor.config.json"
    sign
    check testBridge
fi
exit "$failed"
