// A reader of JSON Schema 2020-12 for the keywords the schemas of the export are written in, and
// no other: the page's Content-Security-Policy lets nothing compile code, as the common
// validators do. A keyword it does not know it refuses at the start, so that a new version of the
// schemas is never read by half. What a schema refuses it names as the export's reader does: the
// fields from the root joined by ".", an item by its index. No DOM.

type Json = unknown;
type Schema = { readonly [keyword: string]: Json };
/** The schemas by the name of their file, as a reference names them. */
export type Schemas = Readonly<Record<string, Schema>>;

const KNOWN = new Set([
  "$schema",
  "$id",
  "$ref",
  "$defs",
  "type",
  "properties",
  "required",
  "unevaluatedProperties",
  "items",
  "minItems",
  "maxItems",
  "enum",
  "const",
  "pattern",
  "minLength",
  "maxLength",
  "minimum",
  "maximum",
  "oneOf",
  "anyOf",
  "not",
  "if",
  "then",
  "else",
]);

const isObject = (value: Json): value is Record<string, Json> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const TYPES: Readonly<Record<string, (value: Json) => boolean>> = {
  object: isObject,
  array: Array.isArray,
  string: (value) => typeof value === "string",
  boolean: (value) => typeof value === "boolean",
  number: (value) => typeof value === "number",
  integer: (value) => Number.isInteger(value),
  null: (value) => value === null,
};

/** The schemas that stand under a keyword of a schema. */
function under(schema: Schema): Schema[] {
  const maps = [schema.properties, schema.$defs].filter(isObject).flatMap(Object.values);
  const lists = [schema.oneOf, schema.anyOf].filter(Array.isArray).flat();
  const alone = [schema.items, schema.not, schema.if, schema.then, schema.else];
  return [...maps, ...lists, ...alone].filter(isObject);
}

/** Refuses a schema with a keyword, a type or a reference this reader does not know. */
function check(schemas: Schemas, file: string, schema: Schema): void {
  for (const keyword of Object.keys(schema)) {
    if (!KNOWN.has(keyword)) throw new Error(`${file}: the keyword ${keyword} is not read`);
  }
  const { type, $ref, unevaluatedProperties } = schema;
  if (type !== undefined && !(typeof type === "string" && type in TYPES)) {
    throw new Error(`${file}: a type that is not read`);
  }
  if (unevaluatedProperties !== undefined && unevaluatedProperties !== false) {
    throw new Error(`${file}: unevaluatedProperties is read as false alone`);
  }
  if ($ref !== undefined) target(schemas, file, String($ref));
  for (const each of under(schema)) check(schemas, file, each);
}

/** What a reference names, in its own file or in another. */
function target(schemas: Schemas, file: string, ref: string): readonly [string, Schema] {
  const [name, path = ""] = ref.split("#");
  const home = name === "" || name === undefined ? file : name;
  let at: Json = schemas[home];
  for (const part of path.split("/").slice(1)) at = isObject(at) ? at[part] : undefined;
  if (!isObject(at)) throw new Error(`${file}: ${ref} names no schema`);
  return [home, at];
}

/** The format's pattern of base64, by which every picture of an export goes. */
const BASE64 = "^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$";

/**
 * What that pattern accepts, read with no group repeated: an engine keeps a place to go back to for
 * each time round one, and V8 overflows its stack on a picture past some 3 MB.
 */
function isBase64(text: string): boolean {
  if (text.length % 4 !== 0) return false;
  const padding = text.endsWith("==") ? 2 : text.endsWith("=") ? 1 : 0;
  return !/[^A-Za-z0-9+/]/.test(text.slice(0, text.length - padding));
}

/** What a schema makes of a value: the places it refuses, and the fields it has read. */
interface Read {
  readonly refused: readonly string[];
  readonly fields: ReadonlySet<string>;
}

/** The schema of a file, by which its values are read: the places it refuses, none when it accepts. */
export function reader(schemas: Schemas): (file: string, value: Json) => string[] {
  for (const [file, schema] of Object.entries(schemas)) check(schemas, file, schema);
  const patterns = new Map<string, RegExp>();
  const matches = (pattern: string, text: string): boolean => {
    if (pattern === BASE64) return isBase64(text);
    const known = patterns.get(pattern) ?? new RegExp(pattern, "u");
    patterns.set(pattern, known);
    return known.test(text);
  };

  function read(file: string, schema: Schema, value: Json, path: readonly string[]): Read {
    const refused: string[] = [];
    const fields = new Set<string>();
    const here = path.join(".");
    const refuse = (when: boolean, name = here) => {
      if (when) refused.push(name);
    };
    const within = (each: Json, from = file): Read => read(from, each as Schema, value, path);
    const take = (each: Read) => {
      refused.push(...each.refused);
      for (const field of each.fields) fields.add(field);
    };

    if (typeof schema.$ref === "string") {
      const [home, named] = target(schemas, file, schema.$ref);
      take(within(named, home));
    }
    if (typeof schema.type === "string") refuse(TYPES[schema.type]?.(value) !== true);
    if ("const" in schema) refuse(value !== schema.const);
    if (Array.isArray(schema.enum)) refuse(!schema.enum.includes(value));
    if (typeof value === "string") {
      const { minLength = 0, maxLength = Number.POSITIVE_INFINITY, pattern } = schema;
      // Counted in code points, as the schemas count, and only where the units leave it open.
      const long = (limit: number) => value.length > limit && [...value].length > limit;
      refuse([...value.slice(0, 2 * Number(minLength))].length < Number(minLength));
      refuse(long(Number(maxLength)));
      if (typeof pattern === "string") refuse(!matches(pattern, value));
    }
    if (typeof value === "number") {
      refuse(value < Number(schema.minimum ?? Number.NEGATIVE_INFINITY));
      refuse(value > Number(schema.maximum ?? Number.POSITIVE_INFINITY));
    }
    if (Array.isArray(value)) {
      refuse(value.length < Number(schema.minItems ?? 0));
      refuse(value.length > Number(schema.maxItems ?? Number.POSITIVE_INFINITY));
      if (isObject(schema.items)) {
        const { items } = schema;
        value.forEach((item, index) => {
          refused.push(...read(file, items, item, [...path, String(index)]).refused);
        });
      }
    }
    if (isObject(value)) {
      for (const name of (schema.required ?? []) as string[]) {
        refuse(!Object.hasOwn(value, name), [...path, name].join("."));
      }
      if (isObject(schema.properties)) {
        for (const [name, each] of Object.entries(schema.properties)) {
          if (!Object.hasOwn(value, name)) continue;
          fields.add(name);
          refused.push(...read(file, each as Schema, value[name], [...path, name]).refused);
        }
      }
    }
    if (Array.isArray(schema.oneOf)) {
      const each = schema.oneOf.map((one) => within(one));
      const accepted = each.filter((one) => one.refused.length === 0);
      if (accepted.length === 1) take(accepted[0] as Read);
      else {
        refuse(true);
        if (accepted.length === 0) for (const one of each) refused.push(...one.refused);
      }
    }
    if (Array.isArray(schema.anyOf)) {
      const each = schema.anyOf.map((one) => within(one));
      const accepted = each.filter((one) => one.refused.length === 0);
      for (const one of accepted) take(one);
      if (accepted.length === 0) {
        refuse(true);
        for (const one of each) refused.push(...one.refused);
      }
    }
    if (schema.not !== undefined) refuse(within(schema.not).refused.length === 0);
    if (schema.if !== undefined) {
      const met = within(schema.if);
      const holds = met.refused.length === 0;
      if (holds) take(met);
      const then = holds ? schema.then : schema.else;
      if (then !== undefined) take(within(then));
    }
    if (schema.unevaluatedProperties === false && isObject(value)) {
      for (const name of Object.keys(value)) {
        if (!fields.has(name)) refused.push([...path, name].join("."));
        fields.add(name);
      }
    }
    return { refused, fields };
  }

  return (file, value) => {
    const schema = schemas[file];
    if (schema === undefined) throw new Error(`no schema ${file}`);
    return [...new Set(read(file, schema, value, []).refused)].sort(byCodeUnits);
  };
}

/** The order the names of what is refused stand in. */
export function byCodeUnits(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}
