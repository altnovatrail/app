// The picture of a technique, which every card of it shows: the things of a small problem and the
// marks a pen makes on them; and a lesson's drawing on paper in the grown-up's card, where it gives
// one. Its box has the picture's own proportions from the start, so nothing moves when the file
// comes: a skeleton fills it while the file is read, and if the file never comes, a plain shape of
// its size stands there, which says its `alt` as the picture would. Its width in the format, the
// width it is shown at, is `--nt-pic-width`, for a card that lays it so. The file comes by the
// package's `media`, as a blob: URL. What is shown is kept with the path it is of, so that a card
// given another technique never shows the last one's file in the new box.
// A package of a format before 0.7 may have a technique with no picture: its card has none.
import type { Media } from "@altnovatrail/spec/canvas";
import type * as open from "@altnovatrail/spec/formatv0/open";
import { type CSSProperties, useEffect, useState } from "react";
import { Sk } from "../app/Skeleton.tsx";

type Shown = { readonly path: string } & ({ readonly url: string } | { readonly failed: true });

export function TechniquePicture({
  picture,
  media,
  language,
  className,
}: {
  readonly picture: open.Picture | undefined;
  /** The package's files; none where the screen has no package to read them from. */
  readonly media: Media | undefined;
  /** The module's explanation language, the language of the picture's `alt`. */
  readonly language: string | undefined;
  readonly className: string;
}) {
  const [shown, setShown] = useState<Shown | undefined>(undefined);
  const path = picture?.picture;
  useEffect(() => {
    if (path === undefined) return;
    if (media === undefined) {
      setShown({ path, failed: true });
      return;
    }
    let current = true;
    let made: string | undefined;
    media(path).then(
      (blob) => {
        if (!current) return;
        made = URL.createObjectURL(blob);
        setShown({ path, url: made });
      },
      () => {
        if (current) setShown({ path, failed: true });
      },
    );
    return () => {
      current = false;
      if (made !== undefined) URL.revokeObjectURL(made);
    };
  }, [media, path]);
  if (picture === undefined) return null;
  const now = shown?.path === picture.picture ? shown : undefined;
  return (
    <span
      className={`nt-technique-pic ${className}`}
      style={
        {
          aspectRatio: `${picture.width} / ${picture.height}`,
          "--nt-pic-width": `${picture.width}px`,
        } as CSSProperties
      }
      {...(language === undefined ? {} : { lang: language })}
    >
      {now === undefined ? (
        <Sk height="100%" radius="0.5rem" />
      ) : "url" in now ? (
        <img src={now.url} alt={picture.alt} width={picture.width} height={picture.height} />
      ) : (
        <span className="nt-technique-pic-alt" role="img" aria-label={picture.alt} />
      )}
    </span>
  );
}
