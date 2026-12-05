// The modules the cognitive map's filter shows, as the profile's database on this device keeps
// them — null for all —, each profile its own; with no device, the screen's own. A choice shows at
// once and is kept after; until the database is read the filter is not known, so that the profile
// does not show all the modules for a moment and then fewer.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Device } from "../storage/device.ts";
import { addProfile, openProfile } from "../storage/profile.ts";

export interface MapModules {
  /** The modules chosen by ID, or null for all of them. */
  readonly kept: readonly string[] | null;
  /** Whether the database has been read, or there is none. */
  readonly ready: boolean;
  readonly choose: (modules: readonly string[] | null) => void;
}

export function useMapModules(profileId: string, device: Device | undefined): MapModules {
  const [held, setHeld] = useState<{
    readonly profileId: string;
    readonly kept: readonly string[] | null;
    readonly ready: boolean;
  }>({ profileId, kept: null, ready: device === undefined });
  const own = held.profileId === profileId;
  const kept = own ? held.kept : null;
  const ready = device === undefined || (own && held.ready);
  // The writes of one profile in the order they were made, so that the last choice is the one kept.
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (device === undefined) return;
    let current = true;
    void openProfile(device, profileId)
      .then((profile) => profile?.mapModules() ?? null)
      .catch(() => null)
      .then((read) => {
        // A choice made while the database was read stands over what it kept.
        if (current) {
          setHeld((now) =>
            now.profileId === profileId && now.ready ? now : { profileId, kept: read, ready: true },
          );
        }
      });
    return () => {
      current = false;
    };
  }, [device, profileId]);
  const choose = useCallback(
    (modules: readonly string[] | null) => {
      setHeld({ profileId, kept: modules, ready: true });
      if (device === undefined) return;
      writes.current = writes.current.then(async () => {
        const profile =
          (await openProfile(device, profileId).catch(() => undefined)) ??
          (await addProfile(device, profileId).catch(() => undefined));
        await profile?.chooseMapModules(modules).catch(() => undefined);
      });
    },
    [device, profileId],
  );
  return { kept, ready, choose };
}
