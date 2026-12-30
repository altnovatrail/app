#!/usr/bin/env bash
# The app for iOS for devices, as Xcode's archive, out of the files of a release and nothing else:
# the archive app-ios_<version>.tar.gz unpacked, and in its ios/App/App/public the web folder that
# its scripts/shell.ts wrote of the site's archive. On a Mac alone, with Xcode chosen by
# DEVELOPER_DIR or xcode-select.
# ios/archive.sh <folder>.xcarchive [SETTING=value…] — settings of the build, as
# APP_BUNDLE_ID=org.example.mine, APP_NAME="My copy", APP_GOOGLE_CLIENT_ID, Google's client of the
# type iOS, and CURRENT_PROJECT_VERSION, the number of the build. The version is the release's, by
# release.json. The Swift packages are those of Package.resolved, by their revisions, and no newer
# one is looked for. The archive has no signature: xcodebuild -exportArchive gives the app one by its
# options. A setting here reaches every target, and Capacitor's package may refuse a profile.
set -euo pipefail
archive="${1:?the folder to write, <name>.xcarchive}"
shift
[[ "$archive" == /* ]] || archive="$PWD/$archive"
cd "$(dirname "$0")"
version=""
if [[ -f ../release.json ]]; then
    version="$(sed -nE 's/^  "version": "v([0-9]+\.[0-9]+\.[0-9]+)",$/\1/p' ../release.json)"
fi
if [[ -z "$version" ]]; then
    echo "ios/archive.sh: no version of a release in release.json beside ios/: this builds a release's files, and ios/build.sh a tree" >&2
    exit 1
fi
if [[ ! -f App/App/public/index.html || ! -f App/App/public/deployment.json ]]; then
    echo "ios/archive.sh: no web folder in ios/App/App/public: scripts/shell.ts writes it" >&2
    exit 1
fi
mkdir -p out
if ! xcodebuild archive -onlyUsePackageVersionsFromResolvedFile -project App/App.xcodeproj -scheme App -derivedDataPath DerivedData \
    -destination 'generic/platform=iOS' -archivePath "$archive" MARKETING_VERSION="$version" CODE_SIGNING_ALLOWED=NO "$@" > out/archive.log 2>&1; then
    grep -E "error:" out/archive.log | sort -u | head -40 >&2 || true
    tail -20 out/archive.log >&2
    exit 1
fi
echo "ios: version $version archived, $archive"
