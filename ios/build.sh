#!/usr/bin/env bash
# The app for iOS and its tests, built for a simulator into ios/DerivedData/, around the web folder
# ios/App/App/public, which `just ios-web` writes first; no simulator needs to run.
# ios/build.sh [SETTING=value…] — settings of the build, as APP_BUNDLE_ID=org.example.mine
# APP_NAME="My copy".
set -euo pipefail
cd "$(dirname "$0")"
if [[ ! -f App/App/public/index.html ]]; then
    echo "ios/build.sh: no web folder in ios/App/App/public: just ios-web writes it" >&2
    exit 1
fi
mkdir -p out
if ! xcodebuild build-for-testing -project App/App.xcodeproj -scheme App -derivedDataPath DerivedData \
    -destination 'generic/platform=iOS Simulator' ARCHS=arm64 CODE_SIGN_IDENTITY=- "$@" > out/build.log 2>&1; then
    grep -E "error:" out/build.log | sort -u | head -40 >&2 || true
    tail -20 out/build.log >&2
    exit 1
fi
echo "ios: built, $PWD/DerivedData/Build/Products/Debug-iphonesimulator/App.app"
