// What the device does once the storage of a profile's works was switched, with no DOM: switched on, it
// sends every work it keeps of the profile; switched off, it lets go of the marks of what the server
// kept, which the server has erased. The adult's page of the profile and the learner's own switch
// share it.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type { Api } from "../api/client.ts";
import type { Device } from "../storage/device.ts";
import { openProfile } from "../storage/profile.ts";
import { createSender, type Draw } from "./stored.ts";

/** What follows a profile's switches, and what hears of a switch from elsewhere. */
export interface Follower {
  /** A switch of this tab: the works sent, or their marks gone. */
  readonly follow: (changed: Profile) => Promise<void>;
  /** The profile as the tab knows it now: switched off elsewhere, no more of its works goes. */
  readonly heard: (profile: Profile) => void;
  /** The works that did not go before sent again: the profile opened, or the connection came back. */
  readonly resume: (profile: Profile) => Promise<void>;
}

/** The follower of one profile: one alone for as long as a switch of it can be pressed. */
export function createFollower(options: {
  readonly api: Api;
  readonly device: Device;
  readonly profileId: string;
  readonly draw: Draw;
  /** api said the storage is off while the works were sent: the profile read again. */
  readonly onProfile: (profile: Profile) => void;
}): Follower {
  const { api, device, profileId, draw, onProfile } = options;
  let on = false;
  const sender = createSender({ api, profileId, draw, storageOn: () => on, onProfile });
  const follow = async (changed: Profile) => {
    on = changed.workStorage;
    // The server keeps no copy of a work now, whatever an earlier mark or put said: once on, each
    // goes again.
    sender.forget();
    const kept = await openProfile(device, profileId).catch(() => undefined);
    if (kept === undefined) return;
    await kept.clearStored().catch(() => {});
    if (on) await sender.putAll(kept);
  };
  return {
    follow,
    async resume(now) {
      on = now.workStorage;
      if (!on) return;
      const kept = await openProfile(device, profileId).catch(() => undefined);
      if (kept !== undefined) await sender.resume(kept);
    },
    heard: (profile) => {
      if (profile.profileId === profileId && !profile.workStorage) on = false;
    },
  };
}
