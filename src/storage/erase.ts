// The erasures that reach past one database, as app has their events. Those within one
// profile — an attempt ended, a lesson ended — are the profile's own (profile.ts). Each takes the
// registry as it is now; a database the browser did not delete stays named, to be erased again at
// the next start (start.ts). The device's settings stay through all of them.
import { openCacheDatabase } from "./cache.ts";
import type { Device } from "./device.ts";
import { openProfileDatabase } from "./profile.ts";
import {
  changeRegistry,
  eraseDatabases,
  liveDatabases,
  nameCopies,
  type Registry,
  readRegistry,
  type SignIn,
} from "./registry.ts";
import { CACHE, FIREBASE_AUTH, FIREBASE_HEARTBEAT, profileDatabase, REGISTRY } from "./schema.ts";
import { eraseSettings } from "./settings.ts";
import { VOICING } from "./voicing.ts";

/** Every database of the account the registry names. */
function accountDatabases(registry: Registry): string[] {
  return [...registry.databases.keys()];
}

/**
 * "Erase everything on this device", and an account that is no more: every profile's database, the
 * cache, the origin's localStorage and sessionStorage, and last the registry. The sign-out alone
 * erases none of it. Firebase Auth's own `signOut()` comes first, from the sign-in.
 * Gives whether all of it is gone; what is not, the next start erases. A copy of the work whose
 * profile the registry does not name, since the system erased the registry while app was open, goes
 * too: named first, as all the rest.
 */
export async function eraseAccount(device: Device): Promise<boolean> {
  // Files that could not be looked at hold up none of the rest, and are looked at by the next start.
  const copied = await (device.backend.copied?.() ?? Promise.resolve([])).catch(() => undefined);
  const found = await readRegistry(device);
  device.webStorage.clear();
  if (found === undefined && copied?.length === 0) return true;
  await changeRegistry(device, async (tx) => {
    await tx.delete("registry", "account");
    await tx.put("registry", "ending", true);
  });
  await nameCopies(device, copied ?? [], true);
  const registry = await readRegistry(device);
  const all = registry === undefined ? [] : accountDatabases(registry);
  if (!(await eraseDatabases(device, all)) || copied === undefined) return false;
  return (await device.remove(REGISTRY)) === "deleted";
}

/**
 * "Erase the profile's data on this device", on the page This device: its database, marked in
 * the registry first, as every erasure; one the browser did not delete the next start erases.
 */
export function eraseProfile(device: Device, profileId: string): Promise<boolean> {
  return eraseDatabases(device, [profileDatabase(profileId)]);
}

/**
 * What "Erase everything on this device" erases past the account's data: the device's
 * settings, and the heartbeats of @firebase/app. The SDK holds its own connection to those and does
 * not close it on versionchange, so their removal is "blocked" while the tab is open: IndexedDB
 * does not cancel it for that, and it goes once that connection closes. Gives whether the
 * settings are gone and the heartbeats' removal did not fail.
 */
export async function eraseDevice(device: Device): Promise<boolean> {
  const settings = await eraseSettings(device);
  const heartbeats = await device.remove(FIREBASE_HEARTBEAT);
  return settings && heartbeats !== "failed";
}

/**
 * An account signed in: if the registry names another, what is left of it goes before anything
 * opens, and the registry names this one. The session is the new account's and stays. The
 * voicing of the device goes too: the new account's adult decides anew.
 */
export async function accountSeen(device: Device, accountId: string): Promise<boolean> {
  const registry = await readRegistry(device);
  if (registry?.account === accountId) return true;
  await changeRegistry(device, async (tx) => {
    await tx.put("registry", "account", { id: accountId });
    await tx.delete("registry", "ending");
    await tx.delete("registry", VOICING);
  });
  if (registry?.account === undefined) return true;
  return eraseDatabases(device, accountDatabases(registry));
}

/**
 * `CAUSE_NO_ACCESS` while the registry names an account: another account signed in, with no account
 * of NovaTrail, and what is left of the one named goes, the voicing of the device with it. So does
 * work that came back from its copy (start.ts) and that no account has claimed.
 */
export async function noAccess(device: Device): Promise<boolean> {
  const registry = await readRegistry(device);
  if (registry === undefined) return true;
  if (registry.account === undefined && liveDatabases(registry, "profile").length === 0)
    return true;
  await changeRegistry(device, async (tx) => {
    await tx.delete("registry", "account");
    await tx.delete("registry", VOICING);
  });
  return eraseDatabases(device, accountDatabases(registry));
}

/**
 * The profiles of the account as `GetAccount` answered: a profile's database it does not list was
 * deleted on another device, and goes. Only for the account the registry names.
 */
export async function profilesListed(
  device: Device,
  accountId: string,
  profileIds: readonly string[],
): Promise<boolean> {
  const registry = await readRegistry(device);
  if (registry === undefined || registry.account !== accountId) return true;
  const listed = new Set(profileIds);
  const gone = [...registry.databases]
    .filter(([, entry]) => entry.kind === "profile" && !listed.has(entry.profileId ?? ""))
    .map(([name]) => name);
  return eraseDatabases(device, gone);
}

/** What came of comparing the project of the sign-in service with the registry's. */
export type SignInCheck = "same" | "erased" | "blocked" | "failed";

/**
 * The project of the sign-in service in /deployment.json, before `initializeAuth`. If the registry
 * has another, Firebase Auth's database and the origin's web storage go, the learners' data stays,
 * and the registry forgets the project until the next sign-in. `"blocked"`: another tab's
 * Firebase Auth holds its database, nothing is erased, and the next start tries again.
 */
export async function signInProject(device: Device, signIn: SignIn): Promise<SignInCheck> {
  const held = (await readRegistry(device))?.signIn;
  if (held === undefined) return "same";
  if (held.projectId === signIn.projectId && held.apiKey === signIn.apiKey) return "same";
  const removal = await device.remove(FIREBASE_AUTH);
  if (removal !== "deleted") return removal;
  device.webStorage.clear();
  await changeRegistry(device, (tx) => tx.delete("registry", "signIn"));
  return "erased";
}

/**
 * Versions withdrawn, as `CheckPackages` told: their open views go from the cache and
 * from every profile's database, and the lessons on them.
 */
export async function versionsWithdrawn(device: Device, digests: readonly string[]): Promise<void> {
  if (digests.length === 0) return;
  const registry = await readRegistry(device);
  if (registry === undefined) return;
  if (liveDatabases(registry, "cache").includes(CACHE)) {
    await (await openCacheDatabase(device))?.withdraw(digests);
  }
  for (const name of liveDatabases(registry, "profile")) {
    await (await openProfileDatabase(device, name))?.withdraw(digests);
  }
}
