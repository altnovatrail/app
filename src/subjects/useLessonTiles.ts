// The lesson on the tile of each module's card on Home, by `ListLessons`: the lesson the answer
// names for the tile, its title, the step to go on with and how many it has, and how many of the
// module's lessons are passed of how many. The cards show at
// once; a module with a current version, not solved on the sheet, takes its lesson when its answer
// has come, and one with no lessons, or whose answer did not come, has none: its card has the tile
// of its tasks alone. Each module is asked once while the screen is shown; the next showing of Home
// asks again, as a lesson may have begun or ended meanwhile.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Api } from "../api/client.ts";
import { tileOf } from "./lessonTile.ts";
import type { LessonTile, ModuleCard } from "./modules.ts";

/** A card's key: the profile, the module, its version and the language its lessons are asked in. */
const keyOf = (profileId: string, card: ModuleCard, language: string) =>
  JSON.stringify([profileId, card.moduleId, card.digest, language]);

/** The cards, each with the lesson of its tile once its answer has come; undefined while none. */
export function useLessonTiles(
  api: Api,
  profileId: string,
  cards: readonly ModuleCard[] | undefined,
  /** The language of the screen, which the lessons' titles are asked in. */
  language: string,
): readonly ModuleCard[] | undefined {
  const [tiles, setTiles] = useState<ReadonlyMap<string, LessonTile | null>>(new Map());
  const asked = useRef(new Set<string>());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    for (const card of cards ?? []) {
      if (card.digest === undefined || card.sheet === true) continue;
      const key = keyOf(profileId, card, language);
      if (asked.current.has(key)) continue;
      asked.current.add(key);
      void api.learning
        .listLessons({ profileId, moduleId: card.moduleId, screenLanguage: language })
        .then(
          (answer) => {
            if (mounted.current) setTiles((held) => new Map(held).set(key, tileOf(answer)));
          },
          () => {
            if (mounted.current) setTiles((held) => new Map(held).set(key, null));
          },
        );
    }
  }, [api, profileId, cards, language]);
  return useMemo(
    () =>
      cards?.map((card) => {
        if (card.digest === undefined || card.sheet === true) return { ...card, lesson: null };
        const tile = tiles.get(keyOf(profileId, card, language));
        return tile === undefined ? card : { ...card, lesson: tile };
      }),
    [cards, tiles, profileId, language],
  );
}
