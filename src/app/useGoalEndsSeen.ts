// What the bell keeps of a profile on this device: the goal's ends it has shown, and the lines the
// learner removed from it — a goal's ends and a legal text's next version —, as the profile's
// database keeps them, each profile its own; with no device, the bell's own while it stands. Until
// the database is read the ends' dot is not known, so that the bell does not show a dot for a
// moment and then none.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Device } from "../storage/device.ts";
import { addProfile, openProfile, type Profile } from "../storage/profile.ts";

export interface GoalEndsSeen {
  /** The keys of the ends shown; empty until read. */
  readonly seen: readonly string[];
  /** The keys of the lines removed; empty until read. */
  readonly gone: readonly string[];
  /** Whether the database has been read, or there is none. */
  readonly ready: boolean;
  /** Keeps these keys as shown, beside those before. */
  readonly see: (keys: readonly string[]) => void;
  /** Keeps the lines of these keys as removed. */
  readonly remove: (keys: readonly string[]) => void;
  /** Takes the lines of these keys back from those removed. */
  readonly restore: (keys: readonly string[]) => void;
}

interface Kept {
  readonly seen: readonly string[];
  readonly gone: readonly string[];
}

interface Held extends Kept {
  readonly profileId: string;
  readonly ready: boolean;
}

const union = (a: readonly string[], b: readonly string[]) => [...new Set([...a, ...b])];

export function useGoalEndsSeen(profileId: string, device: Device | undefined): GoalEndsSeen {
  const [held, setHeld] = useState<Held>({
    profileId,
    seen: [],
    gone: [],
    ready: device === undefined,
  });
  const own = held.profileId === profileId;
  const seen = own ? held.seen : [];
  const gone = own ? held.gone : [];
  const ready = device === undefined || (own && held.ready);
  // The writes of one profile in the order they were made.
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (device === undefined) return;
    let current = true;
    void openProfile(device, profileId)
      .then(
        async (profile): Promise<Kept> => ({
          seen: (await profile?.goalEndsSeen()) ?? [],
          gone: (await profile?.bellGone()) ?? [],
        }),
      )
      .catch((): Kept => ({ seen: [], gone: [] }))
      .then((read) => {
        if (current) {
          // What the bell showed or took away while the database was read stands beside what it kept.
          setHeld((now) => {
            const was: Kept = now.profileId === profileId ? now : { seen: [], gone: [] };
            return {
              profileId,
              seen: union(read.seen, was.seen),
              gone: union(read.gone, was.gone),
              ready: true,
            };
          });
        }
      });
    return () => {
      current = false;
    };
  }, [device, profileId]);
  const change = useCallback(
    (next: (was: Kept) => Kept, write: (profile: Profile) => Promise<unknown>) => {
      setHeld((now) => {
        const was =
          now.profileId === profileId ? now : { seen: [], gone: [], ready: device === undefined };
        return { profileId, ...next(was), ready: was.ready };
      });
      if (device === undefined) return;
      writes.current = writes.current.then(async () => {
        const profile =
          (await openProfile(device, profileId).catch(() => undefined)) ??
          (await addProfile(device, profileId).catch(() => undefined));
        if (profile !== undefined) await write(profile).catch(() => undefined);
      });
    },
    [device, profileId],
  );
  const see = useCallback(
    (keys: readonly string[]) => {
      if (keys.length === 0) return;
      change(
        (was) => ({ seen: union(was.seen, keys), gone: was.gone }),
        (profile) => profile.seeGoalEnds(keys),
      );
    },
    [change],
  );
  const remove = useCallback(
    (keys: readonly string[]) => {
      if (keys.length === 0) return;
      change(
        (was) => ({ seen: was.seen, gone: union(was.gone, keys) }),
        (profile) => profile.removeFromBell(keys),
      );
    },
    [change],
  );
  const restore = useCallback(
    (keys: readonly string[]) => {
      if (keys.length === 0) return;
      change(
        (was) => ({ seen: was.seen, gone: was.gone.filter((key) => !keys.includes(key)) }),
        (profile) => profile.restoreToBell(keys),
      );
    },
    [change],
  );
  return { seen, gone, ready, see, remove, restore };
}
