// The page This device in the section for adults: what app keeps on this device, by profile —
// its unfinished work and about how much space its data takes — and for the whole site — the
// browser's estimate, whether it agreed to keep the data, and what the browser and Safari may erase
// by themselves, with the Home Screen for advice. A profile's data and everything are erased here,
// each asked first (WCAG 3.3.4); everything signs out too. While a work of a profile is not on the
// server as far as this device holds it, the page says that the work is on this device alone.
// In the native shell there is no browser, no Safari and no Home Screen to speak of: the system may
// erase the data, and the work has its second copy in the app's own files.
// After the profiles, the voices of the device and on Android and Linux the leave
// for voicing (../voice/DeviceVoices.tsx). At the owner profile, its own key when it is kept
// here, by its provider and last four, and "Remove key" — the action of the page Own AI key.
// Erasing a profile's data takes its key from memory too.
import type { Profile } from "@altnovatrail/contracts/novatrail/api/v1/account_pb.js";
import { Action } from "@altnovatrail/contracts/novatrail/api/v1/attempt_pb.js";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Avatar } from "../account/Avatar.tsx";
import { keepsWorks } from "../account/children.ts";
import { useApi } from "../api/ApiContext.tsx";
import type { Api } from "../api/client.ts";
import { sizeText } from "../i18n/intl.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { keyed, useHeldKey, useKeyHolder } from "../ownkey/OwnKeyContext.tsx";
import { inShell } from "../shell/shell.ts";
import { type SiteStorage, siteStorage } from "../storage/browser.ts";
import type { Device } from "../storage/device.ts";
import { eraseProfile } from "../storage/erase.ts";
import { keptKey } from "../storage/ownkey.ts";
import { profileUsage, type Usage } from "../storage/profile.ts";
import { DeviceVoices } from "../voice/DeviceVoices.tsx";
import { keptAt } from "../works/kept.ts";
import { inOrder } from "./order.ts";
import { SectionScreen } from "./SectionScreen.tsx";

/**
 * What this device keeps of a profile: its usage, nothing, a database whose erasure waits for the
 * browser, or one that could not be read.
 */
type OnDevice =
  | { readonly kind: "kept"; readonly usage: Usage }
  | { readonly kind: "none" }
  | { readonly kind: "erasing" }
  | { readonly kind: "unreadable" };

/**
 * Whether api keeps a copy of every work this device keeps of the profile: the consent names them, and
 * the last `PutWork` of each work went through, or the device keeps none. A work over 4 MiB, a
 * refusal and a network that failed leave its mark behind, and the warning of its loss stands, as
 * it does while the device is not read yet.
 */
function copiedOnServer(profile: Profile, kept: OnDevice | undefined): boolean {
  if (!keepsWorks(profile)) return false;
  return kept?.kind === "none" || (kept?.kind === "kept" && kept.usage.stored);
}

async function onDevice(device: Device, profile: Profile, api: Api): Promise<OnDevice> {
  const { profileId } = profile;
  try {
    // A mark holds only of the work api names, which another device may have put anew.
    const kept = keepsWorks(profile)
      ? await keptAt(api, profileId, Action.ADULT).catch(() => undefined)
      : undefined;
    const usage = await profileUsage(device, profileId, kept);
    if (usage === undefined) return { kind: "none" };
    return usage === "erasing" ? { kind: "erasing" } : { kind: "kept", usage };
  } catch {
    return { kind: "unreadable" };
  }
}

/**
 * A button that erases, and the question it asks first: the question takes the focus, and gives it
 * back when it is answered no, or yes and the button is still there.
 */
export function Erase({
  label,
  question,
  onErase,
}: {
  readonly label: string;
  readonly question: string;
  readonly onErase: () => Promise<void>;
}) {
  const { words } = useLanguage();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const yes = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (confirming) yes.current?.focus();
    else if (asked.current) button.current?.focus();
    asked.current = confirming;
  }, [confirming]);
  if (!confirming) {
    return (
      <div className="nt-buttons">
        <button
          ref={button}
          type="button"
          className="nt-secondary"
          onClick={() => setConfirming(true)}
        >
          {label}
        </button>
      </div>
    );
  }
  return (
    <fieldset className="nt-buttons">
      <legend>{question}</legend>
      {/* Not disabled while it is under way: a disabled button would drop the focus. */}
      <button
        ref={yes}
        type="button"
        aria-disabled={pending}
        onClick={() => {
          if (pending) return;
          setPending(true);
          void onErase().finally(() => {
            setPending(false);
            setConfirming(false);
          });
        }}
      >
        {words.text("device.erase")}
      </button>
      <button type="button" className="nt-secondary" onClick={() => setConfirming(false)}>
        {words.text("common.cancel")}
      </button>
    </fieldset>
  );
}

/** What the page has read of the device: each profile, and the browser's estimate for the site. */
interface Read {
  readonly kept: ReadonlyMap<string, OnDevice>;
  readonly estimate: Awaited<ReturnType<SiteStorage["estimate"]>>;
}

/** What the page says once an erasure is done: what came of it, or that it did not go through. */
type Said = { readonly status: string } | { readonly alert: string };

function Saying({ said }: { readonly said: Said | undefined }) {
  return (
    <>
      <p role="status">{said !== undefined && "status" in said ? said.status : null}</p>
      {said !== undefined && "alert" in said ? (
        <p role="alert" className="nt-error">
          {said.alert}
        </p>
      ) : null}
    </>
  );
}

/** The own key kept for the owner profile on this device, and "Remove key"; nothing when none is. */
function KeptKeyLine({
  device,
  profileId,
  read,
}: {
  readonly device: Device;
  readonly profileId: string;
  /** What the page read of the profile: the key is read again with it. */
  readonly read: OnDevice | undefined;
}) {
  const holder = useKeyHolder();
  const state = useHeldKey();
  const { words } = useLanguage();
  // Its provider's name and last four alone: never the key.
  const [kept, setKept] = useState<{ readonly name: string; readonly last4: string }>();
  const [said, setSaid] = useState<Said | undefined>(undefined);
  // What of the key may change what the device keeps: a refusal or the opening does not.
  const changed =
    state.status === "open" && state.profileId === profileId
      ? `${state.key?.last4} ${state.key?.kept}`
      : state.status;
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again when the page or the key changes.
  useEffect(() => {
    let current = true;
    void keptKey(device, profileId).then((found) => {
      if (current)
        setKept(found === undefined ? undefined : { name: found.name, last4: found.last4 });
    });
    return () => {
      current = false;
    };
  }, [device, profileId, read, changed]);
  return (
    <>
      {kept === undefined ? null : (
        <>
          <p>{words.text("device.own-key", { provider: kept.name, last4: kept.last4 })}</p>
          <Erase
            label={words.text("ownkey.remove")}
            question={words.text("ownkey.remove-confirm")}
            onErase={async () => {
              await holder.remove(profileId);
              setKept(undefined);
              setSaid({ status: words.text("ownkey.removed") });
            }}
          />
        </>
      )}
      <Saying said={said} />
    </>
  );
}

/** A profile on this device: what it keeps here, and its erasure. */
function ProfileOnDevice({
  device,
  profile,
  shell,
  kept,
  onErased,
}: {
  readonly device: Device;
  readonly profile: Profile;
  readonly shell: boolean;
  /** Not read yet when left out. */
  readonly kept: OnDevice | undefined;
  readonly onErased: () => void;
}) {
  const { language, words } = useLanguage();
  const holder = useKeyHolder();
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [said, setSaid] = useState<Said | undefined>(undefined);
  // All of it erased: nothing is left to erase, its button goes, and the focus comes to the heading.
  // What the browser did not delete keeps the button, to erase again.
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (gone) heading.current?.focus();
  }, [gone]);
  return (
    <section className="nt-group" aria-labelledby={id}>
      <h3 id={id} ref={heading} tabIndex={-1}>
        <Avatar code={profile.avatar} size="menu" />
        <span>{words.text("adults.profile", { pseudonym: profile.pseudonym })}</span>
      </h3>
      {kept?.kind === "kept" ? (
        <p>{words.text("device.unfinished", { count: kept.usage.unfinished })}</p>
      ) : null}
      {kept?.kind === "kept" && kept.usage.bytes !== undefined ? (
        <p>{words.text("device.size", { size: sizeText(language, kept.usage.bytes) })}</p>
      ) : null}
      {kept?.kind === "none" ? <p>{words.text("device.none")}</p> : null}
      {/* Erased, as far as the browser let it: the rest the next start erases. */}
      {kept?.kind === "erasing" ? <p>{words.text("device.left")}</p> : null}
      {kept?.kind === "unreadable" || (kept?.kind === "kept" && kept.usage.bytes === undefined) ? (
        <p>{words.text("device.unreadable")}</p>
      ) : null}
      {keyed(profile) ? (
        <KeptKeyLine device={device} profileId={profile.profileId} read={kept} />
      ) : null}
      {copiedOnServer(profile, kept) ? null : (
        <p>{words.text(shell ? "device.only-here-app" : "device.only-here")}</p>
      )}
      {kept === undefined || kept.kind === "none" || gone ? null : (
        <Erase
          label={words.text("device.erase-profile")}
          question={words.text("device.erase-profile-confirm", { pseudonym: profile.pseudonym })}
          onErase={async () => {
            setSaid(undefined);
            try {
              const all = await eraseProfile(device, profile.profileId);
              // The own key goes from memory with the profile's data, in every tab.
              if (keyed(profile)) await holder.remove(profile.profileId);
              setSaid({ status: words.text(all ? "device.erased" : "device.left") });
              if (all) setGone(true);
              onErased();
            } catch {
              setSaid({ alert: words.text("device.erase-failed") });
            }
          }}
        />
      )}
      <Saying said={said} />
    </section>
  );
}

/** Whether the browser agreed to keep the site's data, and the button that asks it to. */
function Keeping({ site }: { readonly site: SiteStorage }) {
  const { words } = useLanguage();
  // Not read yet, or a browser with nothing to tell: then nothing is said, and nothing asked.
  const [persisted, setPersisted] = useState<boolean | "unknown" | undefined>(undefined);
  const [asked, setAsked] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let current = true;
    void site.persisted().then((kept) => {
      if (current) setPersisted(kept ?? "unknown");
    });
    return () => {
      current = false;
    };
  }, [site]);
  if (persisted === undefined || persisted === "unknown") return null;
  return (
    <>
      {/* Once asked, the answer below says it, and this line would contradict it. */}
      {asked === undefined ? (
        <p>{words.text(persisted ? "device.persisted" : "device.not-persisted")}</p>
      ) : null}
      {persisted || asked !== undefined ? null : (
        <div className="nt-buttons">
          <button
            type="button"
            className="nt-secondary"
            onClick={() => void site.persist().then(setAsked)}
          >
            {words.text("device.persist")}
          </button>
        </div>
      )}
      <p role="status">
        {asked === undefined ? null : words.text(asked ? "device.persisted" : "device.refused")}
      </p>
    </>
  );
}

/** What the native shell's system may erase, and the second copy of the work, whole or not yet. */
function KeptInFiles({ copied }: { readonly copied: boolean | undefined }) {
  const { words } = useLanguage();
  return (
    <>
      <p>{words.text("device.system-erases")}</p>
      <p>{words.text("device.no-backup")}</p>
      <p role="status">{copied === false ? words.text("device.copy-behind") : null}</p>
    </>
  );
}

export function DevicePage({
  device,
  profiles,
  onEraseAll,
  site = siteStorage,
  shell = inShell(),
}: {
  readonly device: Device;
  /** The profiles of the account, as the session has them now. */
  readonly profiles: readonly Profile[];
  /** "Erase everything on this device": the account's data, the device's own, the sign-out. */
  readonly onEraseAll: () => Promise<"erased" | "left" | "failed">;
  /** What the browser tells of the site's storage: its own when left out. */
  readonly site?: SiteStorage;
  /** Whether app is open in the native shell. */
  readonly shell?: boolean;
}) {
  const { language, words } = useLanguage();
  const api = useApi();
  const sorted = useMemo(() => inOrder(profiles, language), [profiles, language]);
  const id = useId();
  const [read, setRead] = useState<Read | undefined>(undefined);
  // Whether the second copy of the work is whole; not known yet, and on the site none, when left out.
  const [copied, setCopied] = useState<boolean | undefined>(undefined);
  const [said, setSaid] = useState<Said | undefined>(undefined);
  // What the device keeps: read when the page opens, and again after each erasure. Only the last
  // read asked is shown, and none once the page has gone.
  const reads = useRef(0);
  const reload = useCallback(() => {
    reads.current += 1;
    const asked = reads.current;
    void (async () => {
      const found = await Promise.all(
        profiles.map(
          async (profile) => [profile.profileId, await onDevice(device, profile, api)] as const,
        ),
      );
      const estimate = await site.estimate();
      if (reads.current === asked) setRead({ kept: new Map(found), estimate });
      const copied = await device.backend.settle?.();
      if (reads.current === asked) setCopied(copied);
    })();
  }, [api, device, profiles, site]);
  useEffect(() => {
    reload();
    return () => {
      reads.current += 1;
    };
  }, [reload]);
  const { kept, estimate } = read ?? {};
  return (
    <SectionScreen title={words.text("device.title")}>
      <h2>{words.text("adults.profiles")}</h2>
      {sorted.map((profile) => (
        <ProfileOnDevice
          key={profile.profileId}
          device={device}
          profile={profile}
          shell={shell}
          kept={kept?.get(profile.profileId)}
          onErased={reload}
        />
      ))}
      <DeviceVoices device={device} />
      {estimate === undefined ? null : (
        <section className="nt-group" aria-labelledby={`${id}-space`}>
          <h2 id={`${id}-space`}>{words.text("device.space")}</h2>
          <p>
            {words.text(shell ? "device.estimate-app" : "device.estimate", {
              usage: sizeText(language, estimate.usage),
              quota: sizeText(language, estimate.quota),
            })}
          </p>
        </section>
      )}
      <section className="nt-group" aria-labelledby={`${id}-keeping`}>
        <h2 id={`${id}-keeping`}>{words.text("device.keeping")}</h2>
        {shell ? (
          <KeptInFiles copied={copied} />
        ) : (
          <>
            <Keeping site={site} />
            <p>{words.text("device.browser-erases")}</p>
            <p>{words.text("device.home-screen")}</p>
          </>
        )}
      </section>
      <section className="nt-group" aria-labelledby={`${id}-erase`}>
        <h2 id={`${id}-erase`}>{words.text("device.erase-all")}</h2>
        <Erase
          label={words.text("device.erase-all")}
          question={words.text("device.erase-all-confirm")}
          onErase={async () => {
            setSaid(undefined);
            // Done, the session signs out and the page goes; only a failure is the page's to say.
            if ((await onEraseAll()) === "failed") {
              setSaid({ alert: words.text("device.erase-all-failed") });
            }
          }}
        />
        <Saying said={said} />
      </section>
    </SectionScreen>
  );
}
