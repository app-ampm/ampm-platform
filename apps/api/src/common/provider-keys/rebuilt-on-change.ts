import type { Env } from "../../env.js";

/**
 * Something made from a few settings, made again once one of them has another value: a provider's client, whose key a Super
 * Admin may change while the API runs (D-436). Between two changes it is the same one every time.
 *
 * @example
 * const mail = rebuiltOnChange(env, ["SMTP_PASSWORD"], () => new SmtpEmailAdapter(transportFor(env)));
 * mail().send(delivery);
 */
export function rebuiltOnChange<T>(
  env: Env,
  names: readonly (keyof Env)[],
  build: () => T,
): () => T {
  let made: { readonly from: readonly unknown[]; readonly value: T } | null = null;
  return () => {
    const from = names.map((name) => env[name]);
    if (!made || from.some((value, index) => value !== made?.from[index])) {
      made = { from, value: build() };
    }
    return made.value;
  };
}
