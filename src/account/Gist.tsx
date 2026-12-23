// The gist of a consent's text on the dark card of adding a learner, as the mockup's `add-consent`
// and `teen-consent`: its caption, then the summary in its own language, in a frame no taller than
// the mockup's, which scrolls past it.
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";

/**
 * A frame of a text takes the keys that scroll it, a stop of Tab, only while its text runs past its
 * height: a frame that does not scroll would be a stop with nothing to do.
 */
export function useScrollStop(frame: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const element = frame.current;
    if (element === null) return;
    // Set on the element, not in JSX: whether it is a stop is known only once its size is.
    const measure = () => {
      if (element.scrollHeight > element.clientHeight) element.tabIndex = 0;
      else element.removeAttribute("tabindex");
    };
    measure();
    // The frame stops growing at its height while its text may still grow: both are watched.
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    for (const child of element.children) watch.observe(child);
    return () => watch.disconnect();
  }, [frame]);
}

/** The frame of a gist, named, a stop of Tab while it scrolls. */
export function GistFrame({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  const frame = useRef<HTMLElement>(null);
  useScrollStop(frame);
  return (
    <section ref={frame} className="nt-gist" aria-label={label}>
      {children}
    </section>
  );
}

/** A gist under its caption. */
export function Gist({
  label,
  caption,
  language,
  summary,
}: {
  readonly label: string;
  readonly caption: string;
  readonly language: string;
  readonly summary: string;
}) {
  return (
    <GistFrame label={label}>
      <p className="nt-gist-caption">{caption}</p>
      <p lang={language === "" ? "en" : language}>{summary}</p>
    </GistFrame>
  );
}
