// The gist of a consent's text on the dark card of adding a learner, as the mockup's `add-consent`
// and `teen-consent`: its caption, then the summary in its own language, in a frame no taller than
// the mockup's, which scrolls past it.
import { useLayoutEffect, useRef, useState } from "react";

/**
 * A gist under its caption. The frame takes the keys that scroll it, a stop of Tab, only while its
 * text runs past its height: a frame that does not scroll would be a stop with nothing to do.
 */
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
  const frame = useRef<HTMLElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useLayoutEffect(() => {
    const element = frame.current;
    if (element === null) return;
    const measure = () => setScrolls(element.scrollHeight > element.clientHeight);
    measure();
    // The frame stops growing at its height while its text may still grow: both are watched.
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    for (const child of element.children) watch.observe(child);
    return () => watch.disconnect();
  }, []);
  return (
    <section ref={frame} className="nt-gist" aria-label={label} tabIndex={scrolls ? 0 : undefined}>
      <p className="nt-gist-caption">{caption}</p>
      <p lang={language === "" ? "en" : language}>{summary}</p>
    </section>
  );
}
