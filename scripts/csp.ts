// The template of the Content Security Policy, csp.json, and the policies built from it.
// The template is an object "directive → string of sources" with the places {api}, {authDomain} and
// {widgets},
// the form infra's rollout reads and builds the header from:
// - the lower layer, a <meta> in the signed index.html, takes `https:` for a source with a place,
//   since the build knows no address, and leaves frame-ancestors out: a <meta> cannot hold it;
// - the header takes the values of /deployment.json for the places, and frame-ancestors 'none' when
//   the template has none, as the rollout does;
// - the page's own whole policy, a second <meta> where no header comes — in the app for iOS —, is
//   the header without frame-ancestors.

/** The template, directive by directive, in its order. */
export type Template = Readonly<Record<string, string>>;

/** The values of the places, from /deployment.json: the origins of api and of the widgets' domain, and the sign-in host. */
export interface Places {
  readonly api: string;
  readonly authDomain: string;
  readonly widgets: string;
}

const DIRECTIVE = /^[a-z]+(?:-[a-z]+)*$/;
const PLACE = /\{([A-Za-z]+)\}/g;
/** Whether a source holds a place; without the global flag, so a test leaves no state behind. */
const HAS_PLACE = /\{[A-Za-z]+\}/;
const PLACES = new Set(["api", "authDomain", "widgets"]);
const ANCESTORS = "frame-ancestors";
const NONE = "'none'";
const LAYER_FIRST =
  /^\s*<!doctype html>\s*<html[^>]*>\s*<head>\s*<meta charset="UTF-8"\s*\/?>\s*<meta http-equiv="Content-Security-Policy" content="[^"]*"\s*\/?>/i;

/** What is wrong with a template, by the rules the rollout refuses it by; empty when nothing is. */
export function templateProblems(template: unknown): string[] {
  if (typeof template !== "object" || template === null || Array.isArray(template)) {
    return ["csp.json is not an object of directives"];
  }
  const problems: string[] = [];
  for (const [directive, sources] of Object.entries(template)) {
    if (!DIRECTIVE.test(directive)) problems.push(`${directive} is no directive's name`);
    // A quote or an angle bracket would also break out of the <meta> the lower layer is written in.
    if (typeof sources !== "string" || sources.trim() === "" || /[;,"<>]/.test(sources)) {
      problems.push(`${directive} is not one string of sources`);
      continue;
    }
    for (const [, place] of sources.matchAll(PLACE)) {
      if (!PLACES.has(place as string)) problems.push(`${directive} has the place {${place}}`);
    }
    if (directive === ANCESTORS && sources !== NONE) problems.push(`${ANCESTORS} is not ${NONE}`);
  }
  return problems;
}

/** A policy from directives and their sources. */
function policy(entries: readonly (readonly [string, readonly string[]])[]): string {
  return entries.map(([directive, sources]) => `${directive} ${sources.join(" ")}`).join("; ");
}

/** The lower layer: `https:` for a source with a place, other https sources then dropped. */
export function lowerLayer(template: Template): string {
  const entries: [string, string[]][] = [];
  for (const [directive, sources] of Object.entries(template)) {
    if (directive === ANCESTORS) continue;
    let list = sources.split(/\s+/).map((source) => (HAS_PLACE.test(source) ? "https:" : source));
    if (list.includes("https:")) {
      list = list.filter((source) => source === "https:" || !source.startsWith("https://"));
    }
    entries.push([directive, [...new Set(list)]]);
  }
  return policy(entries);
}

/** The directives of a template with their places filled from /deployment.json. */
function filled(template: Template, places: Places): [string, string[]][] {
  return Object.entries(template).map(([directive, sources]) => [
    directive,
    sources.replace(PLACE, (_, place: keyof Places) => places[place]).split(/\s+/),
  ]);
}

/** The header: the places filled from /deployment.json, and frame-ancestors 'none'. */
export function header(template: Template, places: Places): string {
  const entries = filled(template, places);
  if (!Object.hasOwn(template, ANCESTORS)) entries.push([ANCESTORS, [NONE]]);
  return policy(entries);
}

/** The <meta> of a policy. */
export function policyTag(content: string): string {
  return `<meta http-equiv="Content-Security-Policy" content="${content}" />`;
}

/** Whether the lower layer is the first thing in <head> after <meta charset>. */
export function layerIsFirst(html: string): boolean {
  return LAYER_FIRST.test(html);
}

/**
 * The page of a build with the whole policy in a second <meta>, right after the lower layer: where
 * no header comes, it narrows the page as the header would. Refused for a page whose lower layer is
 * not first, or that has a second policy already.
 */
export function withWholePolicy(html: string, template: Template, places: Places): string {
  if (!layerIsFirst(html)) {
    throw new Error("the lower layer of the CSP is not first in <head> after <meta charset>");
  }
  if (html.match(/http-equiv="Content-Security-Policy"/gi)?.length !== 1) {
    throw new Error("the page has a second policy already");
  }
  const whole = filled(template, places).filter(([directive]) => directive !== ANCESTORS);
  return html.replace(LAYER_FIRST, (start) => `${start}\n    ${policyTag(policy(whole))}`);
}
