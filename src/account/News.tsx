// What is new in a legal text asked anew, in the frame of a gist: each thing its heading and a line or
// two, from api in the language of the screen; under the frame the way to the whole of each text. A
// text that says nothing new since the version accepted shows its gist instead, so that the frame is
// never empty.
import type { LegalNews, LegalText } from "@altnovatrail/contracts/novatrail/api/v1/legal_pb.js";
import { useRef } from "react";
import { useScrollStop } from "./Gist.tsx";

export function News({
  news,
  texts,
  caption,
  whole,
  onWhole,
}: {
  readonly news: readonly LegalNews[];
  readonly texts: readonly LegalText[];
  readonly caption: string;
  /** The words of the way to a text whole. */
  readonly whole: (text: LegalText) => string;
  readonly onWhole: (id: string) => void;
}) {
  const frame = useRef<HTMLElement>(null);
  useScrollStop(frame);
  const language = texts[0]?.summaryLanguage || "en";
  return (
    <>
      <section ref={frame} className="nt-gist nt-news" aria-label={caption}>
        <p className="nt-gist-caption">{caption}</p>
        {news.length > 0
          ? news.map((each) => (
              <p key={`${each.version} ${each.title}`} lang={language}>
                <strong>{each.title}.</strong> {each.text}
              </p>
            ))
          : texts.map((text) => (
              <p key={text.id} lang={language}>
                {text.summary}
              </p>
            ))}
      </section>
      <div className="nt-keep-links">
        {texts.map((text) => (
          <button key={text.id} type="button" className="nt-link" onClick={() => onWhole(text.id)}>
            {whole(text)}
          </button>
        ))}
      </div>
    </>
  );
}
