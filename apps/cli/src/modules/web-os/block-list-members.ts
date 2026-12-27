import { Option, Schema } from "effect";

const decodeKey = Schema.decodeOption(Schema.fromJsonString(Schema.String));

export function membershipRange(source: string, key: string) {
  let depth = 0;
  let propertyEnd: number | undefined;

  for (const match of source.matchAll(/("(?:\\.|[^"\\])*")\s*:|"(?:\\.|[^"\\])*"|[{}[\]]/gs)) {
    const [token, property] = match;
    if (property && depth === 1 && Option.getOrUndefined(decodeKey(property)) === key) {
      if (propertyEnd !== undefined) return null;
      propertyEnd = match.index + token.length;
    }
    if (token === "{" || token === "[") depth += 1;
    if (token === "}" || token === "]") depth -= 1;
  }

  if (propertyEnd === undefined) return null;
  const array = /^\s*\[[^\]]*\]/.exec(source.slice(propertyEnd));
  return array
    ? { start: source.indexOf("[", propertyEnd), end: propertyEnd + array[0].length }
    : null;
}
