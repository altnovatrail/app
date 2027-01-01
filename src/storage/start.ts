// The start of app's storage of the account — the registry and the databases it names — before
// anything of it opens; the device's settings are none of it: first the work the system erased and
// whose copy is left, where a copy is kept, then the erasures the browser did not finish, then the
// project of the sign-in service against the registry's, then what app closed before it went — the
// work of a correct submission whose words never came — and last the term of 30 days, in every
// profile's database the registry names and in the cache. A step that fails holds up none of the
// others: what it did not do, the next start does.
import { openCacheDatabase } from "./cache.ts";
import type { Device } from "./device.ts";
import { type SignInCheck, signInProject } from "./erase.ts";
import { openProfileDatabase } from "./profile.ts";
import {
  eraseDatabases,
  liveDatabases,
  nameCopies,
  type Registry,
  readRegistry,
  type SignIn,
} from "./registry.ts";
import { KEEP_MS, REGISTRY } from "./schema.ts";

/** Runs a step, and lets its failure go: the storage says so at its next write. */
async function step<T>(work: () => Promise<T>, otherwise: T): Promise<T> {
  try {
    return await work();
  } catch {
    return otherwise;
  }
}

/**
 * Names in the registry each profile whose copy of the work is there and whose database it does not
 * name: a copy never outlives its database but where the system erased the origin's data, the
 * registry with it. The database is made of its copy as it is first opened, below; whose the work is
 * the next sign-in tells, as of every profile here. While an erasure of the account waits to be
 * finished, it is to be erased with the rest. Gives whether the files were looked at.
 */
async function recover(device: Device): Promise<boolean> {
  const copied = (await device.backend.copied?.()) ?? [];
  if (copied.length > 0) await nameCopies(device, copied);
  return true;
}

/** Starts the storage for a deployment's sign-in project; gives what came of comparing it. */
export async function startStorage(device: Device, signIn: SignIn): Promise<SignInCheck> {
  const looked = await step(() => recover(device), false);
  let registry: Registry | undefined;
  try {
    registry = await readRegistry(device);
  } catch {
    // Not compared: the project of the session is not known.
    return "failed";
  }
  if (registry === undefined) return "same";
  await step(async () => {
    const left = [...registry.databases].filter(([, entry]) => entry.erase).map(([name]) => name);
    const erased = await eraseDatabases(device, left);
    // An erasure of the account cut short: once all of it is gone, its registry goes too.
    if (looked && erased && registry.ending && registry.databases.size === left.length) {
      await device.remove(REGISTRY);
    }
  }, undefined);
  const check = await step(() => signInProject(device, signIn), "failed" as SignInCheck);
  // Unchanged for 30 days: last changed then or before.
  const cutoff = device.now() - KEEP_MS;
  // Each database on its own: none waits for another.
  await Promise.all([
    ...liveDatabases(registry, "profile").map((name) =>
      step(async () => {
        const profile = await openProfileDatabase(device, name);
        await profile?.clearCorrectWork();
        await profile?.expire(cutoff);
      }, undefined),
    ),
    ...liveDatabases(registry, "cache").map(() =>
      step(async () => (await openCacheDatabase(device))?.expire(cutoff), undefined),
    ),
  ]);
  return check;
}
