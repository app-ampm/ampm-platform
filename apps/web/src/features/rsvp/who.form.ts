import { rsvpNotUsRequest, type RsvpNotUsRequestInput } from "@ampm/core";

import type { Who } from "./rsvp-draft";

/* Who somebody is, as each of the three pages asks it: looking, "That's not us", and a new link. */

export const WHO_FIELDS = ["name", "phone"] as const;
type WhoErrors = Readonly<Record<string, string>>;

/** What a press does with the name and the number: sends them, or says what is wrong with each. */
export type WhoStep =
  | { readonly kind: "send"; readonly claim: RsvpNotUsRequestInput }
  | { readonly kind: "invalid"; readonly errors: WhoErrors };

/**
 * Reads the fields with the schema the API reads them with, so the words of a mistake are the same.
 *
 * @example
 * whoStep({ name: "Asha", phone: "98200" }, token); // { kind: "invalid", errors: { phone: "…" } }
 */
export function whoStep(who: Who, botToken: string | null): WhoStep {
  const claim = { ...who, ...(botToken === null ? {} : { botToken }) };
  const read = rsvpNotUsRequest.safeParse(claim);
  if (read.success) return { kind: "send", claim };
  const errors: Record<string, string> = {};
  for (const { path, message } of read.error.issues) errors[String(path[0])] ??= message;
  return { kind: "invalid", errors };
}
