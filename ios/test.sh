#!/usr/bin/env bash
# The tests of the app for iOS on one simulator, once ios/build.sh has built it:
# ios/test.sh "<device>" <iOS> [short|full], as ios/test.sh "iPhone 18 Pro" 27.2. short, the word by
# default, opens the app as it was built, up to the sign-in; full also opens it without its
# /deployment.json, and with a page that tries the bridge to the system from frames. The two are
# made of the built app itself, signed anew, so what is tested has no switch for a test in it.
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
check() { # check <test>: one test on the app as it lies now
    say "$1"
    if TEST_RUNNER_SHOTS="$out" xcodebuild test-without-building -project App/App.xcodeproj -scheme App \
        -derivedDataPath DerivedData -destination "id=$udid" -destination-timeout 600 \
        -parallel-testing-enabled NO -only-testing:"AppUITests/ShellTests/$1" > "$out/$1.log" 2>&1; then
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
check testOpens
if [[ "$part" == full ]]; then
    rm "$app/public/deployment.json"
    codesign --force --sign - "$app" 2>> "$out/run.log"
    check testNotSetUp
    cp test/bridge.html test/frame.html "$app/public/"
    jq '.server.appStartPath = "bridge.html"' "$kept/App.app/capacitor.config.json" > "$app/capacitor.config.json"
    codesign --force --sign - "$app" 2>> "$out/run.log"
    check testBridge
fi
exit "$failed"
