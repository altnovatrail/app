// The goal's ends the bell has shown, as the profile's database on this device keeps them, each
// profile its own; with no device, the bell's own while it stands. Until the database is read the
// ends' dot is not known, so that the bell does not show a dot for a moment and then none.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Device } from "../storage/device.ts";
import { addProfile, openProfile } from "../storage/profile.ts";

export interface GoalEndsSeen {
  /** The keys of the ends shown; empty until read. */
  readonly seen: readonly string[];
  /** Whether the database has been read, or there is none. */
  readonly ready: boolean;
  /** Keeps these keys as shown, beside those before. */
  readonly see: (keys: readonly string[]) => void;
}

export function useGoalEndsSeen(profileId: string, device: Device | undefined): GoalEndsSeen {
  const [held, setHeld] = useState<{
    readonly profileId: string;
    readonly seen: readonly string[];
    readonly ready: boolean;
  }>({ profileId, seen: [], ready: device === undefined });
  const own = held.profileId === profileId;
  const seen = own ? held.seen : [];
  const ready = device === undefined || (own && held.ready);
  // The writes of one profile in the order they were made.
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (device === undefined) return;
    let current = true;
    void openProfile(device, profileId)
      .then((profile) => profile?.goalEndsSeen() ?? [])
      .catch((): readonly string[] => [])
      .then((read) => {
        if (current) {
          // What the bell showed while the database was read stands beside what it kept.
          setHeld((now) => ({
            profileId,
            seen: [...new Set([...read, ...(now.profileId === profileId ? now.seen : [])])],
            ready: true,
          }));
        }
      });
    return () => {
      current = false;
    };
  }, [device, profileId]);
  const see = useCallback(
    (keys: readonly string[]) => {
      if (keys.length === 0) return;
      setHeld((now) => {
        const was = now.profileId === profileId ? now : { seen: [], ready: device === undefined };
        return { profileId, seen: [...new Set([...was.seen, ...keys])], ready: was.ready };
      });
      if (device === undefined) return;
      writes.current = writes.current.then(async () => {
        const profile =
          (await openProfile(device, profileId).catch(() => undefined)) ??
          (await addProfile(device, profileId).catch(() => undefined));
        await profile?.seeGoalEnds(keys).catch(() => undefined);
      });
    },
    [device, profileId],
  );
  return { seen, ready, see };
}
