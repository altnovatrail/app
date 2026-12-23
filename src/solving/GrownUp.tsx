// The band under the head of the tutor's panel while grown-up mode is on, as the mockup's
// `solve-grown-on`: what the mode lifts, and Turn off. The PIN before the mode is GrownPin.tsx.
import { Icon } from "../app/Icon.tsx";
import { useLanguage } from "../i18n/LanguageContext.tsx";

export function GrownBand({ onOff }: { readonly onOff: () => void }) {
  const { words } = useLanguage();
  return (
    <div className="nt-grown-band" role="status">
      <span className="nt-grown-band-sign">
        <Icon value="grown-up" />
      </span>
      <span className="nt-grown-band-words">
        <span className="nt-grown-band-title">{words.text("grown.mode")}</span>
        <span>{words.text("grown.band-line")}</span>
      </span>
      <button type="button" className="nt-grown-off" onClick={onOff}>
        {words.text("grown.off")}
      </button>
    </div>
  );
}
