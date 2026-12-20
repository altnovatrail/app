// The cards of a task's techniques: the IDs api gave, at a step or on request, by their
// titles, pictures and descriptions in the open catalog, in the module's text language. An
// ID the catalog does not name has nothing to show.
import type { Media } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { useLanguage } from "../i18n/LanguageContext.tsx";
import { TechniquePicture } from "./TechniquePicture.tsx";

export function TechniqueCards({
  ids,
  catalog,
  language,
  media,
}: {
  readonly ids: readonly string[];
  readonly catalog: open.Techniques | undefined;
  /** The language of the module's texts on the task. */
  readonly language: string | undefined;
  /** The package's files, for the pictures of the techniques. */
  readonly media: Media | undefined;
}) {
  const { words } = useLanguage();
  const lang = language === undefined ? {} : { lang: language };
  const cards = ids.flatMap((id) => {
    const technique = catalog?.techniques[id];
    return technique === undefined ? [] : [{ id, technique }];
  });
  if (cards.length === 0) return null;
  return (
    <ul className="nt-techniques" aria-label={words.text("steps.techniques")}>
      {cards.map(({ id, technique }) => (
        <li key={id} className="nt-card nt-technique-row" {...lang}>
          <TechniquePicture
            picture={technique.picture}
            media={media}
            language={language}
            className="nt-technique-thumb"
          />
          <div>
            <p className="nt-technique-title">{technique.title}</p>
            {technique.description === undefined ? null : <p>{technique.description}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
