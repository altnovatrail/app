// The parts of the screen of solving, the sheet of a task from paper, that stand apart from it:
// the verdict's card above the row and its line in the open panel, the room a card takes there, a
// reading's track of models, "Hint" and the line of the row.
import { Fragment, type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { Icon } from "../app/Icon.tsx";
import type { IconValue } from "../app/icons.ts";
import { useLanguage } from "../i18n/LanguageContext.tsx";

/** What "Hint" needs: whether an action is under way, and what it does. */
export interface HintParts {
  readonly pending: boolean;
  readonly onHint: () => void;
}

/** "Hint", in the row beside Check always, a bulb before its word: it does not send the work. */
export function HintButton({
  parts,
  className = "nt-row-button",
}: {
  readonly parts: HintParts;
  /**
   * Its look: a button of the row, or `nt-act nt-act-hint` at the foot of the tutor's panel, which
   * stands there on a phone alone.
   */
  readonly className?: string;
}) {
  const { words } = useLanguage();
  return (
    <button
      type="button"
      className={`nt-icon-button ${className}`}
      aria-disabled={parts.pending}
      onClick={() => {
        if (!parts.pending) parts.onHint();
      }}
    >
      <Icon value="hint" />
      {words.text("task.hint")}
    </button>
  );
}

/** The line between the row's other buttons and Check, as the mockup's. */
export function RowLine() {
  return <span className="nt-row-line" aria-hidden="true" />;
}

/** What the verdict's card tells: its sign, which `IconValue` draws, or the turning of a reading; an essay's feedback has a card of the same kind, and a task from paper with no key one of its own. */
export type CardKind =
  | "correct"
  | "not-yet"
  | "so-far"
  | "write"
  | "reading"
  | "feedback"
  | "nokey"
  | "grown";

const CARD_SIGNS: Readonly<Record<Exclude<CardKind, "reading">, IconValue>> = {
  correct: "ticked",
  "not-yet": "not-yet",
  // A task from paper with no answer yet and no mistake: the tick, quiet on its tint.
  "so-far": "ticked",
  write: "write",
  feedback: "feedback",
  // A task from paper with no key: a question of its own, as the mockup draws it.
  nokey: "help",
  // Grown-up mode turned on or off, a line of the conversation: its key.
  grown: "grown-up",
};

/** A reading gone on to a later model: the place of the one that now reads, from 0, of models, and their names for an account with the debug mode. */
export interface CardTrack {
  readonly model: number;
  readonly models: number;
  readonly names?: readonly string[] | undefined;
}

/**
 * The track of the models of a reading, the mockup's: one mark a model, a chevron between — a dot,
 * or a pill with the model's name where the card has names —, those done grey, the one that reads
 * the accent with its ring pulsing, those ahead an outline; each steps in after the one before.
 */
function ModelTrack({ model, models, names }: CardTrack) {
  return (
    <span className="nt-track" aria-hidden="true">
      {Array.from({ length: models }, (_, place) => ({ place, name: names?.[place] })).map(
        ({ place, name }) => {
          const at = place < model ? "done" : place === model ? "now" : "ahead";
          return (
            <Fragment key={place}>
              {place === 0 ? null : (
                <span className="nt-track-sep" data-at={at}>
                  <Icon value="more" />
                </span>
              )}
              {name === undefined ? (
                <span className="nt-track-dot" data-at={at} />
              ) : (
                <span className="nt-track-pill" data-at={at}>
                  {at === "done" ? (
                    <span className="nt-track-tick">
                      <Icon value="ticked" />
                    </span>
                  ) : null}
                  {name}
                </span>
              )}
            </Fragment>
          );
        },
      )}
    </span>
  );
}

/**
 * The verdict's card above the row, the mockup's: its sign in a circle of 36, its title and a line
 * under it, and its buttons at its end. A reading gone on to a later model has its turning ring on
 * a tinted disc whose ring pulses, and the track of the models under its line. It is drawn alone:
 * what a screen reader is told of the verdict is the screen's status line, so that nothing is told
 * twice.
 */
export function VerdictCard({
  kind,
  title,
  line,
  track,
  children,
}: {
  readonly kind: CardKind;
  readonly title: string;
  readonly line?: string | undefined;
  /** A reading's track, once it went on to a later model. */
  readonly track?: CardTrack | undefined;
  /** Its buttons. */
  readonly children?: ReactNode;
}) {
  const closer = kind === "reading" && track !== undefined;
  return (
    <div className="nt-card-verdict nt-glass" data-kind={kind} data-closer={closer || undefined}>
      <span className="nt-card-sign" aria-hidden="true">
        {kind === "reading" ? <span className="nt-spin" /> : <Icon value={CARD_SIGNS[kind]} />}
      </span>
      <div className="nt-card-words">
        <span className="nt-card-title">{title}</span>
        {line === undefined || line === "" ? null : <span className="nt-card-line">{line}</span>}
        {kind === "reading" && track !== undefined ? <ModelTrack {...track} /> : null}
      </div>
      {children}
    </div>
  );
}

/**
 * The verdict as a line of the open panel, the mockup's `task-rung`: its sign in a circle of 22, its
 * title and the line under it. Like the card, drawn alone: the screen's status line tells it.
 */
export function VerdictLine({
  kind,
  title,
  line,
}: {
  readonly kind: CardKind;
  readonly title: string;
  readonly line?: string | undefined;
}) {
  return (
    <div className="nt-verdict-line" data-kind={kind}>
      <span className="nt-card-sign" aria-hidden="true">
        {kind === "reading" ? <span className="nt-spin" /> : <Icon value={CARD_SIGNS[kind]} />}
      </span>
      <span className="nt-card-words">
        <span className="nt-card-title">{title}</span>
        {line === undefined || line === "" ? null : <span className="nt-card-line">{line}</span>}
      </span>
    </div>
  );
}

/**
 * The style property by which the sheet learns how far above its bars at the bottom a card above
 * the row may reach: the tracing paper the element lays keeps above it.
 */
export const CARD_ROOM = "--novatrail-canvas-card-room";

/** A card that may stand above the row, as its room measures it. */
export interface RoomCard {
  readonly kind: Exclude<CardKind, "grown">;
  readonly title: string;
  readonly line: string;
  /** A reading's track of models, its marks the dots of an account without the debug mode. */
  readonly models?: number;
  /** Each button's word, and whether it is a link, as Hint is, or a button on the accent's tint. */
  readonly buttons: readonly { readonly word: string; readonly link?: boolean }[];
}

/**
 * The room of the cards that may stand above the row, measured before any stands there: each card
 * laid out as `VerdictCard` lays it, unseen, at the foot's width with the tutor's panel shut, as a
 * card stands only then, so that the tallest, the foot's gap under it and the row — taller than the
 * sheet's bars where it wraps — give how far above the bars a card may reach. The sheet is told
 * it: the element lays the tracing paper before a card comes, and laid again then it would move an
 * option from under the finger that tapped it. The words are drawn by CSS from `data-word`, so
 * that no text of the page says them twice.
 */
export function CardRoom({
  sheet,
  row,
  cards,
}: {
  /** The sheet that keeps clear of the room. */
  readonly sheet: RefObject<HTMLElement | null>;
  /** The row the cards stand above. */
  readonly row: RefObject<HTMLElement | null>;
  readonly cards: readonly RoomCard[];
}) {
  const room = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = sheet.current;
    const place = room.current;
    const under = row.current;
    const foot = place?.parentElement;
    if (element === null || place === null || under === null || foot == null) return;
    const tell = () => {
      const below = under.getBoundingClientRect();
      // A row out of sight, under the phone's tutor's sheet, has no card above it either.
      if (below.height === 0) return;
      const tallest = Math.max(
        ...[...place.children].map((card) => card.getBoundingClientRect().height),
      );
      // The room's padding is the sheet's bars, resolved as the sheet resolves them.
      const bars = Number.parseFloat(getComputedStyle(place).paddingBlockEnd);
      const gap = Number.parseFloat(getComputedStyle(foot).rowGap);
      const reach = tallest + gap + element.getBoundingClientRect().bottom - below.top - bars;
      element.style.setProperty(CARD_ROOM, `${Math.max(0, Math.ceil(reach))}px`);
    };
    tell();
    const watch = new ResizeObserver(tell);
    watch.observe(place);
    watch.observe(under);
    return () => {
      watch.disconnect();
      element.style.removeProperty(CARD_ROOM);
    };
  }, [sheet, row]);
  return (
    <div ref={room} className="nt-card-room" aria-hidden="true" inert>
      {/* Two options of the same words have cards alike: the list is the task's, and never reordered. */}
      {cards.map((card, index) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: cards may be alike, and the list stays as it is.
          key={index}
          className="nt-card-verdict nt-glass"
          data-kind={card.kind}
        >
          <span className="nt-card-sign">
            {card.kind === "reading" ? (
              <span className="nt-spin" />
            ) : (
              <Icon value={CARD_SIGNS[card.kind]} />
            )}
          </span>
          <div className="nt-card-words">
            <span className="nt-card-title" data-word={card.title} />
            <span className="nt-card-line" data-word={card.line} />
            {/* Every model done: no mark pulses while nobody sees it. */}
            {card.models === undefined ? null : (
              <ModelTrack model={card.models} models={card.models} />
            )}
          </div>
          {card.buttons.map(({ word, link }) => (
            <button
              key={word}
              type="button"
              tabIndex={-1}
              className={link === true ? "nt-card-link" : "nt-card-button"}
              data-word={word}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
