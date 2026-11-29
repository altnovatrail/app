// What the module page reads of a module's current version, beside its card: the manifest with the
// counts of its tasks, its skill graph, its technique catalog and its example tasks — open views by
// the digest, the same for every viewer —, and on a connected module that is not on the sheet how
// many lessons it has for the profile, read apart, so that connecting a module on its page leaves
// the rest as it stands. The manifest is the page: without it the page fails and offers to ask
// again. Any other part that cannot be had leaves its block out, as a part the module does not have.
import { useEffect, useState } from "react";
import { useApi } from "../api/ApiContext.tsx";
import { type Failure, parseFailure } from "../api/failure.ts";
import { usePackages } from "../packages/PackagesContext.tsx";
import type { OpenViews } from "../packages/views.ts";
import type { PageInput } from "./modulePage.ts";

/** What the page has read: its open views, and the lessons apart. */
export type PageParts = Omit<PageInput, "card" | "own">;

export type PageRead =
  | { readonly status: "loading" }
  | { readonly status: "failed"; readonly failure: Failure }
  | { readonly status: "done"; readonly read: PageParts };

/** What a part that cannot be had gives: nothing. */
const none = (): undefined => undefined;

/** The open views of a module's page, by the digest of its current version. */
export async function readPage(views: OpenViews, digest: string): Promise<PageParts> {
  const [manifest, graph, techniques, examples] = await Promise.all([
    views.countedManifest(digest),
    views.get(digest, "skill-graph").catch(none),
    views.get(digest, "techniques").catch(none),
    views.examples(digest).catch(() => []),
  ]);
  if (manifest === undefined) throw new Error("api: a package without its manifest");
  return {
    manifest: manifest.view,
    ...(manifest.counts === undefined ? {} : { counts: manifest.counts }),
    ...(graph === undefined ? {} : { graph }),
    ...(techniques === undefined ? {} : { techniques: techniques.view }),
    examples,
  };
}

/** The module page's parts for the profile, by the module's ID and current version; again on a retry. */
export function useModulePage(
  profileId: string,
  moduleId: string,
  digest: string | undefined,
  /** The module is connected and not on the sheet: it has lessons for the profile. */
  withLessons: boolean,
): { readonly page: PageRead; readonly retry: () => void } {
  const api = useApi();
  const { views } = usePackages();
  const [page, setPage] = useState<PageRead>({ status: "loading" });
  const [lessons, setLessons] = useState<{ readonly key: string; readonly count: number }>();
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a retry reads the parts again.
  useEffect(() => {
    if (digest === undefined) return;
    let current = true;
    setPage({ status: "loading" });
    readPage(views, digest).then(
      (read) => {
        if (current) setPage({ status: "done", read });
      },
      (reason: unknown) => {
        if (current) setPage({ status: "failed", failure: parseFailure(reason) });
      },
    );
    return () => {
      current = false;
    };
  }, [views, digest, attempt]);
  const key = JSON.stringify([profileId, moduleId, digest]);
  useEffect(() => {
    if (!withLessons) return;
    let current = true;
    api.learning.listLessons({ profileId, moduleId }).then(
      (list) => {
        if (current) setLessons({ key, count: list.lessons.length });
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [api, profileId, moduleId, key, withLessons]);
  const count = withLessons && lessons?.key === key ? lessons.count : undefined;
  return {
    page:
      page.status === "done" && count !== undefined
        ? { status: "done", read: { ...page.read, lessons: count } }
        : page,
    retry: () => setAttempt((n) => n + 1),
  };
}
