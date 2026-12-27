import {
  isAppError,
  saveProviderKeys,
  type ErrorDetail,
  type ProviderKeySetView,
  type SaveProviderKeys,
} from "@ampm/core";

import { fieldWords } from "./keys.words";

/*
 * What is typed into a provider's sheet, and what is sent of it (D-436). A secret that is there already is left out unless
 * a new one was pasted, so changing a sender doesn't take the key to hand. No fetching.
 */

/** By the names of the set's parts, with the code and the mobile that takes the test message beside them. */
export type KeyDraft = Readonly<Record<string, string>>;
export type KeyErrors = Readonly<Record<string, string | undefined>>;

export const CODE = "code";
export const TEST_MOBILE = "testMobile";

/** What the sheet opens with: everything that is no secret, as it is now. */
export function keyDraftOf({ set, parts }: ProviderKeySetView): KeyDraft {
  return Object.fromEntries(
    parts.map(({ name, isSecret, shown }) => {
      if (isSecret) return [name, ""];
      const { kind } = fieldWords(set, name);
      return [name, shown ?? (kind === "switch" ? "false" : "")];
    }),
  );
}

/** The parts that go: what was typed, and null for an optional one that was emptied. */
function changedValues(view: ProviderKeySetView, draft: KeyDraft): Record<string, string | null> {
  const sent: Record<string, string | null> = {};
  for (const { name, isSecret, shown } of view.parts) {
    const typed = (draft[name] ?? "").trim();
    if (typed !== "") {
      if (isSecret || typed !== shown) sent[name] = typed;
    } else if (!isSecret && shown !== null) sent[name] = null;
  }
  return sent;
}

/** Needed and neither there nor typed. */
function missing({ set, parts }: ProviderKeySetView, draft: KeyDraft): KeyErrors {
  const empty = parts.filter(({ name, isSecret, shown }) => {
    if (fieldWords(set, name).isOptional || (draft[name] ?? "").trim() !== "") return false;
    return !(isSecret && shown !== null);
  });
  return Object.fromEntries(empty.map(({ name }) => [name, "This is needed"]));
}

/** Where the server's or the contract's words go: `values.apiKey` is the field `apiKey`. */
export function keyErrorsOf(details: readonly ErrorDetail[]): KeyErrors {
  return Object.fromEntries(
    details.flatMap(({ path, message }) =>
      path ? [[path.replace(/^values\./, ""), message] as const] : [],
    ),
  );
}

export type KeyFormResult =
  | { readonly body: SaveProviderKeys; readonly errors: null }
  | { readonly body: null; readonly errors: KeyErrors };

/**
 * What to send, or what is wrong with it, field by field.
 *
 *   keyFormBody(view, draft, true); // { body: null, errors: { code: "Six digits" } }
 */
export function keyFormBody(
  view: ProviderKeySetView,
  draft: KeyDraft,
  asksForCode: boolean,
): KeyFormResult {
  const code = draft[CODE] ?? "";
  const mobile = (draft[TEST_MOBILE] ?? "").replace(/[\s-]+/g, "");
  const parsed = saveProviderKeys.safeParse({
    set: view.set,
    values: changedValues(view, draft),
    ...(view.set === "sms" ? { testMobile: mobile } : {}),
    ...(asksForCode ? { code } : {}),
  });
  const wrong = parsed.success
    ? {}
    : keyErrorsOf(
        parsed.error.issues.map(({ path, message }) => ({ path: path.join("."), message })),
      );
  const errors = { ...wrong, ...missing(view, draft) };
  if (parsed.success && Object.keys(errors).length === 0)
    return { body: parsed.data, errors: null };
  return { body: null, errors };
}

/** The errors a refusal puts on the fields; none when it is about something else. */
export function refusedFields(error: unknown): KeyErrors {
  return isAppError(error) && error.code === "validation_failed"
    ? keyErrorsOf(error.details ?? [])
    : {};
}
