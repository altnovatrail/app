// The settings of a profile on their way to api, as an adult changes them on the profile's page:
// each is shown at once and sent by itself, `UpdateProfile`, one request at a time, so that api
// takes them in the order they were made; those changed while a request is away go together in the
// next. The queue is the client's of api and outlives the page, so that a page left and opened
// again shows what is still on its way and goes on with it, and a change that failed meanwhile
// says why there. A change that does not go through is dropped, and the page shows the profile's
// value again. A request that answers with the whole profile waits for the queue first
// (`settingsSent`): else a late answer from before it would take its place. No DOM.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import type { Api } from "../api/client.ts";
import { ApiError, type Failure, parseFailure } from "../api/failure.ts";
import { changed, type ProfileForm, settingsOf } from "./settings.ts";

export type Edits = Partial<ProfileForm>;

export interface QueueState {
  /** What the adult changed and api has not kept yet. */
  readonly edits: Edits;
  /** Why the last change of a field did not go through, until the field changes again. */
  readonly failures: { readonly [field in keyof ProfileForm]?: Failure };
  /** Everything changed since the page opened is kept. */
  readonly saved: boolean;
}

/** Who hears of an answer, the session, and of a request away: the callbacks of the page last open. */
export interface Hearers {
  readonly onSaved: (profile: Profile) => void;
  readonly onFailed: (failure: Failure) => void;
  /** Requests begin to go, or nothing is away any more: what is away, a closed tab would cut off. */
  readonly onAway: (away: boolean) => void;
}

/** `of` without the fields `drop` names. */
function without<T extends object>(of: T, drop: (key: string, value: unknown) => boolean): T {
  return Object.fromEntries(Object.entries(of).filter(([key, value]) => !drop(key, value))) as T;
}

export class SettingsQueue {
  private state: QueueState = { edits: {}, failures: {}, saved: false };
  private readonly listeners = new Set<() => void>();
  private hearers: Hearers | undefined;
  private away: Promise<void> | undefined;

  private readonly api: Api;
  private readonly profileId: string;

  constructor(api: Api, profileId: string) {
    this.api = api;
    this.profileId = profileId;
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly snapshot = () => this.state;

  /** The page open now hears of the answers, those to a page before it among them. */
  hear(hearers: Hearers): void {
    this.hearers = hearers;
  }

  /** The page goes: what it has said of a failure and of what was kept is not said again. */
  seen(): void {
    this.show({ ...this.state, failures: {}, saved: false });
  }

  /**
   * Changes settings of the profile the page shows. One that is the profile's already is no change;
   * but while a request is away it is sent all the same, since that request may change the field.
   */
  edit(profile: Profile, change: Edits): void {
    const edits = this.away === undefined ? changed(profile, change) : change;
    this.show({
      edits: { ...this.state.edits, ...edits },
      failures: without(this.state.failures, (key) => key in change),
      saved: false,
    });
    if (this.away === undefined && Object.keys(edits).length > 0) {
      this.away = this.send();
    }
  }

  /** Once nothing is away. */
  async sent(): Promise<void> {
    await this.away;
  }

  private show(state: QueueState): void {
    this.state = state;
    for (const listener of this.listeners) listener();
  }

  private async send(): Promise<void> {
    this.hearers?.onAway(true);
    while (Object.keys(this.state.edits).length > 0) {
      const sent = this.state.edits;
      const failure = await this.ask(sent);
      // An edit made while the request was away stays, and goes next.
      const edits = without(this.state.edits, (key, value) => sent[key as keyof Edits] === value);
      const failures = without(this.state.failures, (key) => key in sent);
      this.show({
        edits,
        failures:
          failure === undefined
            ? failures
            : {
                ...failures,
                ...Object.fromEntries(Object.keys(sent).map((key) => [key, failure])),
              },
        saved: failure === undefined && Object.keys(edits).length === 0,
      });
    }
    this.hearers?.onAway(false);
    // Here, not once the promise is through: an edit between the two would find no one to send it.
    this.away = undefined;
  }

  /** One request: what it failed by, if it did. The session has the profile before the edits go. */
  private async ask(sent: Edits): Promise<Failure | undefined> {
    let profile: Profile | undefined;
    try {
      const { profileId } = this;
      const settings = settingsOf(sent);
      ({ profile } = await this.api.account.updateProfile({ profileId, settings }));
      if (profile === undefined) throw new ApiError({ kind: "invalid" });
    } catch (reason) {
      const failure = parseFailure(reason);
      this.hearers?.onFailed(failure);
      return failure;
    }
    this.hearers?.onSaved(profile);
    return undefined;
  }
}

const queues = new WeakMap<Api, Map<string, SettingsQueue>>();

/** The one queue of a profile's settings to this client of api. */
export function settingsQueue(api: Api, profileId: string): SettingsQueue {
  let ofApi = queues.get(api);
  if (ofApi === undefined) {
    ofApi = new Map();
    queues.set(api, ofApi);
  }
  let queue = ofApi.get(profileId);
  if (queue === undefined) {
    queue = new SettingsQueue(api, profileId);
    ofApi.set(profileId, queue);
  }
  return queue;
}

/** Once no change of the profile's settings is on its way. */
export async function settingsSent(api: Api, profileId: string): Promise<void> {
  await queues.get(api)?.get(profileId)?.sent();
}
