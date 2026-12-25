// A button that shows its icon alone: only the buttons of spec's closed list, each
// with its caption as its accessible name and a tooltip of the same words (Tooltip.tsx).
import type { ComponentProps, FocusEvent, ReactNode, Ref } from "react";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { fill, type Key } from "../i18n/words.ts";
import { Icon } from "./Icon.tsx";
import type { IconValue } from "./icons.ts";
import { useHostRef, useTooltip } from "./Tooltip.tsx";

/**
 * The closed list: each button that shows no caption, its icon — none for the grabber,
 * which draws a bar — and the caption that names it. A button joins the list only once spec's
 * closed list holds it, and then app's own decision on the buttons without a caption.
 */
export const CAPTIONLESS = {
  back: { icon: "back", word: "icon.back" },
  close: { icon: "close", word: "common.close" },
  "previous-task": { icon: "previous-task", word: "icon.previous-task" },
  "next-task": { icon: "next-task", word: "icon.next-task" },
  "read-aloud": { icon: "read-aloud", word: "voice.read" },
  voicing: { icon: "voicing", word: "voice.toggle" },
  help: { icon: "help", word: "icon.help" },
  tutor: { icon: "tutor", word: "icon.tutor" },
  // The grabber of the tutor's sheet on a phone, 88 × 44, named by what it does next.
  "full-screen": { icon: undefined, word: "icon.full-screen" },
  "half-screen": { icon: undefined, word: "icon.half-screen" },
  // The buttons of a task from paper: the camera's shutter and its way to the photos, and the
  // cross and the corner of a frame drawn by hand.
  "take-photo": { icon: "camera", word: "icon.take-photo" },
  "choose-photos": { icon: "photos", word: "icon.choose-photos" },
  "remove-frame": { icon: "close", word: "icon.remove-frame" },
  "resize-frame": { icon: "resize", word: "icon.resize-frame" },
  // At the top right of Home, Subjects and the skill map: the notifications, a bell; and the ring of
  // tutor time where it shows its sign in place of the share — none of today's used, or all of it.
  notifications: { icon: "notifications", word: "bell.title" },
  // In the notifications: the trash of the heading, which removes every line, and the × at a
  // line's end, named with the line it removes.
  "remove-notifications": { icon: "trash", word: "bell.clear" },
  "remove-notification": { icon: "close", word: "bell.remove-line" },
  "tutor-time-fresh": { icon: "quota-fresh", word: "quota.ring-fresh" },
  "tutor-time-out": { icon: "quota-out", word: "quota.ring-out" },
  // Under the field of a request on the page to pick from: the microphone, off until voice
  // comes, and Send; and in place of both while an answer is awaited, Stop.
  "ask-voice": { icon: "microphone", word: "paper.ask-voice" },
  "ask-send": { icon: "send", word: "paper.ask-send" },
  "ask-stop": { icon: "stop", word: "tutor.stop" },
  // On a module's card on Home: its skill map, described by the module's title.
  "skill-map": { icon: "skill-map", word: "skillmap.title" },
  // In the head of the tutor's panel on a task from paper: grown-up mode's key, pressed while it
  // is on; and the delete key of the grown-ups' PIN it asks.
  "grown-up": { icon: "grown-up", word: "grown.mode" },
  "pin-delete": { icon: "pin-delete", word: "grown.pin-delete" },
  // In the head of the line marker's pop-over: the flag that opens the form of a report.
  report: { icon: "report", word: "report.button" },
  // Last in the top bar of a module's task: the flag that opens the form of a report of the task,
  // and the same with a lock on it, before the grown-ups' PIN.
  "report-task": { icon: "report", word: "report.task" },
  "report-task-pin": { icon: "report", word: "report.task-pin" },
  // On Home's "Tasks from my paper", beside "Open camera": a photo or a scan of the device, and the
  // solving history, whose mark counts the pages kept.
  "from-file": { icon: "from-file", word: "home.file" },
  "solving-history": { icon: "history", word: "paper.pages" },
  // The week bar of the cognitive map's Progress: a week back and forward, the task's ‹ ›.
  "week-back": { icon: "previous-task", word: "cognitive.week-back" },
  "week-forward": { icon: "next-task", word: "cognitive.week-forward" },
} as const satisfies Record<string, { icon: IconValue | undefined; word: Key }>;

/** A button of the closed list. */
export type Captionless = keyof typeof CAPTIONLESS;

/**
 * The captions a button of the list takes in place of its own, each for its button alone, where they
 * name where it goes: back in a lesson is "Leave the lesson", as the mockup's, back from a
 * task "Back to Home", or "Back to the map" from a task the cognitive map began, the section for
 * adults' close "Close the settings", a legal page's back "Back to the list", and the × of a
 * goal's line of the bell, which removes its earlier ends too, "Remove the notifications of the goal".
 */
export const INSTEAD = {
  "lesson.leave": "back",
  "task.home": "back",
  "task.map": "back",
  "adults.close": "close",
  "legal.back": "back",
  "bell.remove-goal": "remove-notification",
  "bell.remove-child-goal": "remove-notification",
} as const satisfies Partial<Record<Key, Captionless>>;

/** A caption of INSTEAD. */
export type Instead = keyof typeof INSTEAD;

/** The captions of INSTEAD that the button `V` takes. */
export type InsteadOf<V extends Captionless> = {
  [K in Instead]: (typeof INSTEAD)[K] extends V ? K : never;
}[Instead];

export interface IconButtonProps<V extends Captionless = Captionless>
  extends Omit<ComponentProps<"button">, "children" | "type" | "ref"> {
  /** Which button of the list it is: its icon and its name. */
  readonly value: V;
  /** Whether what it stands for is chosen, on or open: then its icon is the fill, where it has one. */
  readonly chosen?: boolean;
  /** The button itself, for what opens from it: a pop-over that gives the focus back to it. */
  readonly ref?: Ref<HTMLButtonElement>;
  /** Its caption in place of the list's, one of INSTEAD for this button. */
  readonly caption?: InsteadOf<V>;
  /** What fills the places of its caption: the title of the line a × removes. */
  readonly captionValues?: Readonly<Record<string, string>>;
  /**
   * What stands on the icon's corner, hidden from assistive technology, which hears it in the
   * button's description instead: the number of pages the solving history keeps.
   */
  readonly mark?: ReactNode;
}

export function IconButton<V extends Captionless>({
  value,
  chosen = false,
  caption: named,
  captionValues = {},
  mark,
  className,
  onFocus,
  onBlur,
  ref,
  ...button
}: IconButtonProps<V>) {
  const { words } = useLanguage();
  const { icon, word } = CAPTIONLESS[value];
  const caption = fill(words.pattern((named as Instead | undefined) ?? word), captionValues);
  const expanded = button["aria-expanded"] === true || button["aria-expanded"] === "true";
  const tooltip = useTooltip<HTMLButtonElement>(caption, { open: expanded });
  const { host } = tooltip;
  const setButton = useHostRef(host, ref);

  return tooltip.wrap(
    <button
      ref={setButton}
      type="button"
      className={["nt-icon-only", icon === undefined ? "nt-grabber" : undefined, className]
        .filter(Boolean)
        .join(" ")}
      aria-label={caption}
      onFocus={(event: FocusEvent<HTMLButtonElement>) => {
        tooltip.onFocus(event);
        onFocus?.(event);
      }}
      onBlur={(event: FocusEvent<HTMLButtonElement>) => {
        tooltip.onBlur();
        onBlur?.(event);
      }}
      {...button}
    >
      {icon === undefined ? (
        <span className="nt-grabber-bar" aria-hidden="true" />
      ) : (
        <Icon value={icon} chosen={chosen} />
      )}
      {mark}
    </button>,
  );
}
