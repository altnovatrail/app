// The icon of the app for iOS from the mockup: the pair of pictures, light and dark, that
// draft/mockup/icon/icon.json of a folder of spec names, copied into the catalog of assets under
// names of their own, so that nothing in app says which one is chosen.
// `node scripts/ios-icon.ts <spec>`, run by `just ios-icon`.
import { copyFileSync, existsSync, readFileSync } from "node:fs";

/** Where the catalog keeps the icon. */
export const ICON = "ios/App/App/Assets.xcassets/AppIcon.appiconset";

/** The chosen pictures of a folder of spec; undefined where the folder has no icon yet. */
export function iconOf(spec: string): { light: string; dark: string } | undefined {
  const folder = `${spec}/draft/mockup/icon`;
  if (!existsSync(`${folder}/icon.json`)) return undefined;
  const { chosen } = JSON.parse(readFileSync(`${folder}/icon.json`, "utf8")) as { chosen: unknown };
  if (typeof chosen !== "string" || !/^[a-z-]+$/.test(chosen)) {
    throw new Error("icon.json names no picture");
  }
  return { light: `${folder}/${chosen}.png`, dark: `${folder}/${chosen}-dark.png` };
}

/** The command: 0 once the catalog has the pair, 1 with the reason when there is none. */
export function run(spec: string | undefined, to = ICON): number {
  const pair = iconOf(spec ?? "spec");
  if (pair === undefined) {
    console.error(
      `ios-icon: ${spec ?? "spec"} has no icon: draft/mockup/icon/icon.json is not there`,
    );
    return 1;
  }
  copyFileSync(pair.light, `${to}/light.png`);
  copyFileSync(pair.dark, `${to}/dark.png`);
  console.log(`ios-icon: ${to} written`);
  return 0;
}

if (import.meta.main) process.exit(run(process.argv[2]));
