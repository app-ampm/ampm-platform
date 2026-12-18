/**
 * The token of an invitation or password-reset link (D-232). The API puts it in the fragment
 * (`/activate#token=…`), which no browser sends to a server or a proxy log; links sent before that carry
 * it in the query (`?token=…`), and still work until they expire.
 */

/** The first non-blank value of a query parameter that may be repeated. */
export function firstToken(value: string | string[] | undefined): string | undefined {
  const values = Array.isArray(value) ? value : [value];
  return values.map((token) => token?.trim()).find((token) => Boolean(token));
}

/**
 * The `token` in a URL's fragment, or undefined.
 *
 * @example
 * tokenInFragment("#token=abc%2B1"); // "abc+1"
 * tokenInFragment("ampm://activate#token=abc"); // "abc"
 */
export function tokenInFragment(urlOrHash: string): string | undefined {
  const at = urlOrHash.indexOf("#");
  if (at < 0) return undefined;
  return firstToken(new URLSearchParams(urlOrHash.slice(at + 1)).get("token") ?? undefined);
}
