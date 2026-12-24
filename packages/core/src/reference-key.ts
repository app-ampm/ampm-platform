const KEY_MAX = 64;

/**
 * The stable key a new reference row is filed under, from its name: lowercase words joined by underscores,
 * starting with a letter; `prefix` goes before a name that starts with a digit. Empty when the name holds
 * no letter or digit.
 *
 * @example
 * keyFromName("Instagram — Spring 2027", "source"); // "instagram_spring_2027"
 * keyFromName("2nd reception", "function"); // "function_2nd_reception"
 */
export function keyFromName(name: string, prefix: string): string {
  const words = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (words === "") return "";
  const key = /^[a-z]/.test(words) ? words : `${prefix}_${words}`;
  return key.slice(0, KEY_MAX).replace(/_+$/, "");
}
