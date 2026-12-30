#!/usr/bin/env bash
# Whether a change touches the app for iOS, so that a machine with macOS is worth taking:
# ios/changed.sh <base> <head> prints true or false. What counts: the project but for the walk, which
# the pass of a pull request does not run, app's one place that knows the shell, the script that writes
# the shell's web folder and the policy it writes, the versions of Capacitor — in package.json, which
# holds them exact — and the workflow itself.
set -euo pipefail
base="${1:?the commit the change is against}" head="${2:?the commit of the change}"
files="$(git diff --name-only "$base...$head" -- ios ':!ios/walk' src/shell scripts/shell.ts scripts/csp.ts csp.json .github/workflows/ios.yml)"
versions="$(git diff --unified=0 "$base...$head" -- package.json | grep -E '^[+-] +"@capacitor/' || true)"
if [[ -n "$files$versions" ]]; then echo true; else echo false; fi
