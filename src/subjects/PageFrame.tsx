// The frame of a page over Subjects, a module's or a course's: it comes in from the right over
// Subjects and the row of places, which its container makes inert. Its top row holds the way back,
// named by where it goes, and what else the page puts there; a swipe from the left edge goes back
// too. The window's title is the page's while it stands, and the page's heading takes the focus as
// it opens and again as its content takes the place of its shapes.
import { type PointerEvent, type ReactNode, useEffect, useRef } from "react";
import { Icon } from "../app/Icon.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";

/** How near the left edge a swipe back starts, and how far right it goes, CSS px. */
const EDGE = 24;
const SWIPE = 72;

export function PageFrame({
  title,
  back,
  onBack,
  bar,
  read,
  children,
}: {
  readonly title: string;
  /** Where the way back goes: "Subjects", or the course a grade's page was opened from. */
  readonly back: string;
  readonly onBack: () => void;
  /** What the top row holds after the way back. */
  readonly bar?: ReactNode;
  /** What the page has read: the heading takes the focus again as it changes. */
  readonly read: string;
  readonly children: ReactNode;
}) {
  const { language, words } = useLanguage();
  const root = useRef<HTMLElement>(null);
  const edge = useRef<number | undefined>(undefined);

  useEffect(() => {
    const before = document.title;
    document.title = words.text("app.document-title", { screen: title });
    return () => {
      document.title = before;
    };
  }, [title, words]);

  // The heading takes the focus as the page opens — from its opener, inert beneath it —, and again
  // as the page's content takes the place of its shapes, while the focus is not on the page's own
  // controls.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the focus moves as the read ends.
  useEffect(() => {
    const at = document.activeElement;
    const page = root.current;
    if (page === null) return;
    if (at === null || !page.contains(at) || at === page || at.tagName === "H1") {
      page.querySelector<HTMLHeadingElement>("h1")?.focus();
    }
  }, [read]);

  return (
    <section
      ref={root}
      className="nt-mp"
      aria-label={title}
      lang={language}
      onPointerDown={(event: PointerEvent<HTMLElement>) => {
        const left = event.currentTarget.getBoundingClientRect().left;
        edge.current = event.clientX - left < EDGE ? event.clientX : undefined;
      }}
      onPointerUp={(event: PointerEvent<HTMLElement>) => {
        const from = edge.current;
        edge.current = undefined;
        if (from !== undefined && event.clientX - from > SWIPE) onBack();
      }}
      onPointerCancel={() => {
        edge.current = undefined;
      }}
    >
      <div className="nt-mp-bar">
        <button type="button" className="nt-mp-pill nt-icon-text" onClick={onBack}>
          <Icon value="back" />
          {back}
        </button>
        {bar}
      </div>
      {children}
    </section>
  );
}
