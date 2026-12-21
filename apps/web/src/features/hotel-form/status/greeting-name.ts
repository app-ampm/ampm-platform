/** Short words that open a name without being it. */
const TITLES = new Set([
  "mr",
  "mrs",
  "ms",
  "miss",
  "dr",
  "prof",
  "shri",
  "smt",
  "sir",
  "col",
  "capt",
]);

/**
 * The name to greet a person by: their first name, or the whole name when it opens with a title or an
 * initial ("Dr Asha Rao", "R. Kumar").
 *
 * @example
 * greetingNameOf("Rekha Nair"); // "Rekha"
 */
export function greetingNameOf(fullName: string): string {
  const name = fullName.trim();
  const first = name.split(/\s+/)[0] ?? name;
  const word = first.replace(/\.$/, "").toLowerCase();
  const isGivenName = Array.from(word).length > 1 && !word.includes(".") && !TITLES.has(word);
  return isGivenName ? first : name;
}
