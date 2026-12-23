// The sign-in and the account of this tab (the contract), with no DOM: who is signed in,
// the account `GetAccount` gives at the start and after each sign-in, and what the device erases on
// each. An account in the registry other than the one api names goes before anything of the app
// opens; a profile the list does not hold goes; a failure of the network erases nothing. A user
// with no account gets the invite code, an account with no owner's profile gets that profile, and
// the learner chosen lives in memory alone. A deactivated account opens on its own screen at every
// sign-in, in place of the choice, and a learner whose profile is deactivated meanwhile goes back to
// the choice; a refusal for a deactivation erases nothing. The sign-out leaves the sign-in service and erases
// nothing; "Erase everything on this device" signs out first, then erases; the account deleted
// signs out too, then erases everything of it.
import type { Account, Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Cause } from "@altnovatrail/contracts/novatrail/api/v1/cause_pb.js";
import type { LegalTextRef } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import type { Api } from "../api/client.ts";
import { type Failure, parseFailure, refusedWith } from "../api/failure.ts";
import type { PackageChecks } from "../packages/checks.ts";
import type { SignInResult, SignInService } from "../signin/service.ts";
import type { Device } from "../storage/device.ts";
import { accountSeen, eraseAccount, eraseDevice, profilesListed } from "../storage/erase.ts";
import { openProfileDatabase } from "../storage/profile.ts";
import { eraseDatabases, readRegistry, type SignIn, setSignIn } from "../storage/registry.ts";
import { profileDatabase } from "../storage/schema.ts";
import { ageShut } from "./children.ts";
import { accountOff, profileOff } from "./deactivation.ts";
import { withSettings } from "./settings.ts";

export type SessionState =
  /** The sign-in service has not read its session yet. */
  | { readonly step: "starting" }
  /** Nobody signed in; `result` is what came of the last window, if anything is to be said. */
  | { readonly step: "signed-out"; readonly result?: SignInResult }
  /** `GetAccount` asked. */
  | { readonly step: "loading" }
  /** api did not answer: nothing is erased, and a retry asks again. */
  | { readonly step: "offline" }
  /** The registry could not be read or written: nothing of the account opens. */
  | { readonly step: "unreadable" }
  /**
   * What another account left on the device could not be erased yet — another tab holds it —, so
   * nothing of this account opens; a retry erases it again.
   */
  | { readonly step: "held" }
  /** api answered with a failure no step of the session is for. */
  | { readonly step: "failed"; readonly failure: Failure }
  /** The user has no account: the invite code, and the statement of being 18 or older. */
  | { readonly step: "invite" }
  /** The account has no owner's profile yet. */
  | { readonly step: "owner-profile"; readonly account: Account }
  /** The choice of the learner; `first` when the registry did not name the account before. */
  | {
      readonly step: "choose";
      readonly account: Account;
      readonly owner: Profile;
      readonly first: boolean;
    }
  /** A learner chosen, in memory alone. */
  | { readonly step: "learning"; readonly account: Account; readonly learner: Profile }
  /** The account is deactivated: its own screen, with no learner, until it is returned. */
  | { readonly step: "off"; readonly account: Account };

/** What came of a form that asks api: done, the form's own refusal, or a failure to show. */
export type FormResult<Own extends string> = "done" | Own | Failure;

/** The pseudonym api takes: trimmed at its ends, from 1 to 30 Unicode code points. */
export function pseudonymOf(text: string): string | undefined {
  const trimmed = text.trim();
  const length = [...trimmed].length;
  return length >= 1 && length <= 30 ? trimmed : undefined;
}

/**
 * The marks of the works on the server go from each profile whose storage of works is off, as
 * `GetAccount` names it: switched off on another device or in a closed tab, it erased the copies.
 * A database that does not open keeps its marks until the next start.
 */
export async function marksFollow(device: Device, profiles: readonly Profile[]): Promise<void> {
  const registry = await readRegistry(device);
  for (const profile of profiles) {
    if (profile.workStorage) continue;
    const name = profileDatabase(profile.profileId);
    const entry = registry?.databases.get(name);
    if (entry === undefined || entry.erase) continue;
    const kept = await openProfileDatabase(device, name).catch(() => undefined);
    await kept?.clearStored().catch(() => {});
  }
}

/** Whether a learner's profile opens on no learner's screen: shut till its age, or deactivated. */
function shut(profile: Profile): boolean {
  return !profile.owner && (ageShut(profile) || profileOff(profile));
}

export interface SessionOptions {
  readonly api: Api;
  readonly device: Device;
  readonly service: SignInService;
  /** The project of the sign-in service in /deployment.json, which the registry keeps. */
  readonly project: SignIn;
  /** The checks of packages: they start once an account is there, and stop when it goes. */
  readonly checks?: PackageChecks;
}

/**
 * How long the account read at the start stands for the one the first frame's bell would read: a
 * tab left on the choice of the learner for longer reads it again, as a goal may have ended since.
 */
export const READING_MS = 60_000;

export class Session {
  private readonly options: SessionOptions;
  private state: SessionState = { step: "starting" };
  private readonly listeners = new Set<() => void>();
  /** The user the session went by last; a new one starts again. */
  private user: string | null | undefined;
  /** Each load is a run: the answer of one that another has replaced is dropped. */
  private run = 0;
  private stopService: (() => void) | undefined;
  private stopShut: (() => void) | undefined;
  /** "Erase everything" under way: no user it signs out starts anything until it has erased. */
  private leaving = false;
  /**
   * The account whose first sign-in on this device this is: the registry did not name it. It stays
   * so through the making of its owner's profile, until a learner is chosen.
   */
  private fresh: string | undefined;
  /** When api named the account, until a screen of the learner's takes that answer. */
  private named: number | undefined;

  constructor(options: SessionOptions) {
    this.options = options;
  }

  readonly snapshot = (): SessionState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Follows the sign-in service; once for a session, however often it is called. */
  start(): void {
    if (this.stopService !== undefined) return;
    this.stopService = this.options.service.subscribe(() => this.userChanged());
    // A refusal of any screen that shuts a profile, or finds it deactivated, reads the account
    // again: the learner whose profile is shut goes to the choice, and a deactivated account to
    // its own screen.
    this.stopShut = this.options.api.onShut?.(() => void this.refresh());
    this.userChanged();
  }

  stop(): void {
    // A load still under way is this session's no more, and a start again goes by the user then.
    this.run += 1;
    this.user = undefined;
    this.stopService?.();
    this.stopService = undefined;
    this.stopShut?.();
    this.stopShut = undefined;
    this.options.checks?.stop();
  }

  private set(state: SessionState): void {
    const opened = state.step === "choose" || state.step === "learning";
    const was = this.state.step === "choose" || this.state.step === "learning";
    this.state = state;
    if (opened && !was) {
      this.options.checks?.start();
      void this.options.checks?.check();
    } else if (!opened && was) {
      this.options.checks?.stop();
    }
    for (const listener of [...this.listeners]) listener();
  }

  private userChanged(): void {
    if (this.leaving) return;
    const user = this.options.service.user();
    if (user === this.user) return;
    this.user = user;
    if (user === undefined) {
      this.set({ step: "starting" });
    } else if (user === null) {
      this.run += 1;
      this.set({ step: "signed-out" });
    } else {
      void this.load();
    }
  }

  /** Asks `GetAccount`, and erases on the device by its answer. */
  async load(): Promise<void> {
    this.run += 1;
    const run = this.run;
    this.set({ step: "loading" });
    try {
      await setSignIn(this.options.device, this.options.project);
    } catch {
      if (run === this.run) this.set({ step: "unreadable" });
      return;
    }
    let account: Account | undefined;
    try {
      account = (await this.options.api.account.getAccount({})).account;
    } catch (reason) {
      if (run === this.run) this.failed(parseFailure(reason));
      return;
    }
    await this.seen(run, account);
  }

  /**
   * An account api named: the registry names it — another one it named before goes first — and
   * the profiles it no longer has go; then the owner's profile, or its making.
   */
  private async seen(run: number, account: Account | undefined): Promise<void> {
    if (run !== this.run) return;
    if (account === undefined) {
      this.set({ step: "failed", failure: { kind: "invalid" } });
      return;
    }
    const { device } = this.options;
    try {
      if ((await readRegistry(device))?.account !== account.accountId) {
        this.fresh = account.accountId;
      }
      await accountSeen(device, account.accountId);
      // Whatever is still to be erased goes before anything opens, as at the start: a
      // database another tab holds keeps this account shut until it is gone.
      const left = [...((await readRegistry(device))?.databases ?? [])]
        .filter(([, entry]) => entry.erase)
        .map(([name]) => name);
      if (!(await eraseDatabases(device, left))) {
        if (run === this.run) this.set({ step: "held" });
        return;
      }
      // A profile deleted elsewhere that cannot go yet is not shown, and the next start erases it.
      await profilesListed(
        device,
        account.accountId,
        account.profiles.map((profile) => profile.profileId),
      );
      await marksFollow(device, account.profiles).catch(() => {});
    } catch {
      if (run === this.run) this.set({ step: "unreadable" });
      return;
    }
    if (run !== this.run) return;
    if (accountOff(account)) {
      this.set({ step: "off", account });
      return;
    }
    const owner = account.profiles.find((profile) => profile.owner);
    this.named = Date.now();
    this.set(
      owner === undefined
        ? { step: "owner-profile", account }
        : { step: "choose", account, owner, first: this.fresh === account.accountId },
    );
  }

  /** What a failure of `GetAccount` comes to. */
  private failed(failure: Failure): void {
    switch (failure.kind) {
      case "no-access":
        // What was left of an account the registry named, the client erased already.
        this.set({ step: "invite" });
        return;
      case "offline":
        this.set({ step: "offline" });
        return;
      case "sign-in":
      case "account-gone":
        this.set({ step: "signed-out" });
        return;
      default:
        this.set({ step: "failed", failure });
    }
  }

  /**
   * A failure of a change of a profile in the section for adults: one that is the session's own
   * moves it, and a profile api no longer has — deleted on another device — asks for the account
   * again, which erases it here. The page shows the rest; a refusal that shuts a profile reads the
   * account again by the client, as on every screen.
   */
  profileFailed(failure: Failure): void {
    if (refusedWith(failure, Cause.NO_PROFILE)) void this.load();
    else this.formFailure(failure);
  }

  /** A failure of a form: one that is the session's own moves it, the rest the form shows. */
  private formFailure(failure: Failure): Failure {
    if (failure.kind === "sign-in" || failure.kind === "account-gone") this.failed(failure);
    return failure;
  }

  /**
   * The sign-in window, on a press. Signed in as the user already there — a sign-in that could not
   * be renewed — asks for the account again, as a new user would.
   */
  async signIn(): Promise<SignInResult> {
    const before = this.options.service.user();
    const result = await this.options.service.signIn();
    if (result.kind === "done") {
      // Another user is the service's to tell, and that starts the load; the same one is not.
      if (this.state.step === "signed-out" && this.options.service.user() === before) {
        void this.load();
      }
    } else if (this.state.step === "signed-out") {
      this.set({ step: "signed-out", ...(result.kind === "closed" ? {} : { result }) });
    }
    return result;
  }

  /**
   * `CreateAccount` with the invite code — the form sends it trimmed at its ends, and api ignores
   * dashes and spaces within it —, the statement of being 18 or older, and the versions of the
   * privacy policy and the terms of use the owner accepted, as `GetLegalTexts` gave them: none while none is in force. A version no
   * longer current is the form's to show anew.
   */
  async createAccount(
    inviteCode: string,
    acceptedTexts: readonly Pick<LegalTextRef, "id" | "version">[] = [],
  ): Promise<FormResult<"code-not-accepted" | "text-not-current">> {
    const run = this.run;
    try {
      const answer = await this.options.api.account.createAccount({
        inviteCode,
        adultStated: true,
        acceptedTexts: [...acceptedTexts],
      });
      await this.seen(run, answer.account);
      return "done";
    } catch (reason) {
      const failure = parseFailure(reason);
      if (refusedWith(failure, Cause.CODE_NOT_ACCEPTED)) return "code-not-accepted";
      if (refusedWith(failure, Cause.TEXT_NOT_CURRENT)) return "text-not-current";
      if (refusedWith(failure, Cause.ALREADY_EXISTS)) {
        await this.load();
        return "done";
      }
      return this.formFailure(failure);
    }
  }

  /**
   * `CreateOwnerProfile`, of the category `adult`, with the owner's country and pseudonym, and the
   * language of the screen as the language of the learner's screens, as the contract has a new
   * profile take the language of the section for adults.
   */
  async createOwnerProfile(
    pseudonym: string,
    country: string,
    language: string,
    avatar?: string,
  ): Promise<FormResult<"country-not-accepted">> {
    try {
      // An avatar left unchosen is no field: the profile shows the set's own.
      await this.options.api.account.createOwnerProfile({
        country,
        settings: {
          pseudonym,
          interfaceLanguage: language,
          ...(avatar === undefined ? {} : { avatar }),
        },
      });
    } catch (reason) {
      const failure = parseFailure(reason);
      if (refusedWith(failure, Cause.COUNTRY_NOT_ACCEPTED)) return "country-not-accepted";
      if (!refusedWith(failure, Cause.ALREADY_EXISTS)) return this.formFailure(failure);
    }
    await this.load();
    return "done";
  }

  /**
   * The learner chosen, by the ID of a profile of the account: the owner's when none is named. The
   * screen asks the PIN before the owner's profile while the account holds a child.
   */
  choose(profileId?: string): void {
    if (this.state.step !== "choose") return;
    const { account, owner } = this.state;
    const learner =
      profileId === undefined
        ? owner
        : account.profiles.find((profile) => profile.profileId === profileId);
    if (learner === undefined) return;
    this.fresh = undefined;
    this.set({ step: "learning", account, learner });
  }

  /** The grown-ups' PIN set, by this tab or on another device: the account has one now. */
  pinWasSet(): void {
    const state = this.state;
    if ((state.step !== "choose" && state.step !== "learning") || state.account.pinSet) return;
    this.set({ ...state, account: { ...state.account, pinSet: true } });
  }

  /**
   * The account as `GetAccount` now names it, while the account is open, on the step it is on: the
   * learner chosen stays chosen while the account still holds the profile and it is neither shut
   * till an adult gives its age again nor deactivated, else the choice comes; a deactivated account
   * goes to its own screen.
   */
  private renewed(account: Account): void {
    const state = this.state;
    if (state.step !== "choose" && state.step !== "learning") return;
    const owner = account.profiles.find((profile) => profile.owner);
    if (owner === undefined || account.accountId !== state.account.accountId) return;
    if (accountOff(account)) {
      this.set({ step: "off", account });
      return;
    }
    const fresh =
      state.step === "learning"
        ? account.profiles.find((profile) => profile.profileId === state.learner.profileId)
        : undefined;
    if (state.step !== "learning" || fresh === undefined || shut(fresh)) {
      this.set({ step: "choose", account, owner, first: state.step === "choose" && state.first });
      return;
    }
    // The learner keeps what the tab holds of them — the attempt, the runs, the settings as given —
    // and takes api's settings, as a profile changed does.
    const learner = withSettings(state.learner, fresh);
    const profiles = account.profiles.map((profile) =>
      profile.profileId === learner.profileId ? learner : profile,
    );
    this.set({ step: "learning", account: { ...account, profiles }, learner });
  }

  /**
   * `GetAccount` again while the account is open, with no wait shown: a child's profile made, or a
   * consent taken back, on the choice of the learner or in Settings. A failure, or an answer of
   * another account, leaves the account as it stands for the next start to read.
   */
  async refresh(): Promise<void> {
    if (this.state.step !== "choose" && this.state.step !== "learning") return;
    const run = this.run;
    let account: Account | undefined;
    try {
      account = (await this.options.api.account.getAccount({})).account;
    } catch {
      return;
    }
    if (account === undefined || run !== this.run) return;
    this.renewed(account);
  }

  /**
   * A profile api deleted — a child's in Settings, or a learner's by their own withdrawal, a
   * deactivated account's too: it leaves the account at once — the choice comes if it was the
   * learner —, its database goes from the device, unless another tab holds it, which the
   * next start then erases, and the account is read again.
   */
  async profileDeleted(profileId: string): Promise<void> {
    const state = this.state;
    if (state.step !== "choose" && state.step !== "learning" && state.step !== "off") return;
    const account = {
      ...state.account,
      profiles: state.account.profiles.filter((profile) => profile.profileId !== profileId),
    };
    if (state.step === "off") this.set({ step: "off", account });
    else this.renewed(account);
    await profilesListed(
      this.options.device,
      account.accountId,
      account.profiles.map((profile) => profile.profileId),
    ).catch(() => false);
    if (state.step === "off") await this.reread();
    else await this.refresh();
  }

  /**
   * A profile api changed — in this tab, or in another that told of it —: the account's profile of
   * its ID takes its settings, the learner chosen too, unless the change shuts the learner's profile
   * till its age is given again, or deactivates it: then the choice comes. An account that holds no such profile is
   * another's, and stays as it is.
   */
  profileChanged(changed: Profile): void {
    const state = this.state;
    if (state.step !== "choose" && state.step !== "learning") return;
    const before = state.account.profiles.find(
      (profile) => profile.profileId === changed.profileId,
    );
    if (before === undefined) return;
    const after = withSettings(before, changed);
    const swap = (profile: Profile) => (profile.profileId === changed.profileId ? after : profile);
    const account = { ...state.account, profiles: state.account.profiles.map(swap) };
    if (state.step === "learning" && state.learner.profileId === after.profileId) {
      if (shut(after)) {
        const owner = account.profiles.find((profile) => profile.owner) ?? after;
        this.set({ step: "choose", account, owner, first: false });
        return;
      }
    }
    this.set(
      state.step === "choose"
        ? { ...state, account, owner: swap(state.owner) }
        : { ...state, account, learner: swap(state.learner) },
    );
  }

  /**
   * The account as api gave it after its deactivation or its return, by this tab or another: a
   * deactivated one goes to its own screen, one returned to the choice of the learner, as a
   * sign-in would open it.
   */
  async accountChanged(account: Account): Promise<void> {
    const state = this.state;
    if (state.step !== "choose" && state.step !== "learning" && state.step !== "off") return;
    if (account.accountId !== state.account.accountId) return;
    this.run += 1;
    await this.seen(this.run, account);
  }

  /**
   * The owner accepted the texts asked anew: the account as api gave it, the step and the learner
   * chosen kept, since nothing of the learning changed.
   */
  textsAccepted(account: Account): void {
    this.renewed(account);
  }

  /**
   * `GetAccount` again for another tab's change of the account, with no wait shown: an answer of
   * another account, or a failure, leaves the step as it stands.
   */
  async reread(): Promise<void> {
    const state = this.state;
    if (state.step !== "choose" && state.step !== "learning" && state.step !== "off") return;
    const run = this.run;
    let account: Account | undefined;
    try {
      account = (await this.options.api.account.getAccount({})).account;
    } catch {
      return;
    }
    if (account === undefined || run !== this.run) return;
    await this.accountChanged(account);
  }

  /**
   * The account api deleted: the sign-out, then everything of it on this device, as a refusal that
   * finds it gone has it, with no token refreshed; the sign-in comes next. What another tab holds,
   * the next start erases.
   */
  async accountDeleted(): Promise<void> {
    this.run += 1;
    this.leaving = true;
    this.set({ step: "loading" });
    await this.options.service.signOut().catch(() => {});
    await eraseAccount(this.options.device).catch(() => false);
    this.leaving = false;
    this.user = undefined;
    this.userChanged();
  }

  /**
   * Whether the profiles are as api just named them to the session, within `READING_MS`, no screen
   * of the learner's having taken that answer: true once an answer, to the first that asks. The
   * frame's bell, asking as it opens, then reads no account of its own — one `GetAccount` a start —,
   * and a screen where api may end a goal takes the answer away from the frame that opens after it.
   */
  takeReading(): boolean {
    const named = this.named;
    this.named = undefined;
    return named !== undefined && Date.now() - named < READING_MS;
  }

  /** Back to the choice of the learner: "Switch learner". */
  switchLearner(): void {
    if (this.state.step !== "learning") return;
    const { account, learner } = this.state;
    const owner = account.profiles.find((profile) => profile.owner) ?? learner;
    this.set({ step: "choose", account, owner, first: false });
  }

  /**
   * The sign-out: of the sign-in service alone. Everything of the account stays on this device, for
   * its next sign-in, until another account signs in here. `false` when the service did not
   * sign out: the session stays where it was.
   */
  async signOut(): Promise<boolean> {
    try {
      await this.options.service.signOut();
    } catch {
      return false;
    }
    this.userChanged();
    return true;
  }

  /**
   * "Erase everything on this device": the sign-out, then everything of the account on this device,
   * the device's settings and the heartbeats of @firebase/app. `"erased"` when all of it is
   * gone, `"left"` when some is, which the next start erases of the account, and `"failed"` when
   * the service did not sign out: then nothing is erased, since the same user would open the
   * account again over its data gone.
   */
  async eraseEverything(): Promise<"erased" | "left" | "failed"> {
    try {
      await this.options.service.signOut();
    } catch {
      return "failed";
    }
    this.run += 1;
    this.leaving = true;
    this.set({ step: "loading" });
    const account = await eraseAccount(this.options.device).catch(() => false);
    const device = await eraseDevice(this.options.device).catch(() => false);
    const erased = account && device;
    this.leaving = false;
    // Whoever the service names now — nobody, once it has signed out — the session starts from.
    this.user = undefined;
    this.userChanged();
    return erased ? "erased" : "left";
  }
}
