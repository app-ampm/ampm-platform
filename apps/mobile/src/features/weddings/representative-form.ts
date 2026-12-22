import {
  isAppError,
  weddingRepresentativeAddRequest,
  type ClientSide,
  type WeddingFamilyOption,
  type WeddingRepresentativeAddInput,
} from "@ampm/core";

/*
 * Pure form logic for asking someone to represent the family (D-309): the draft, what it still needs of
 * the person chosen, and the request, checked by the contract the API checks.
 */

/** Someone who is not one of the client's people yet. */
export const SOMEONE_NEW = "new";

export interface RepresentativeDraft {
  /** One of the client's people, someone new, or nobody chosen yet. */
  readonly who: WeddingFamilyOption | typeof SOMEONE_NEW | null;
  readonly side: ClientSide | null;
  readonly name: string;
  readonly relation: string;
  readonly email: string;
  readonly phone: string;
}

export type RepresentativeField = Exclude<keyof RepresentativeDraft, "side"> | "clientSide";
export type RepresentativeErrors = Readonly<Partial<Record<RepresentativeField, string>>>;

const MESSAGES: Readonly<Record<RepresentativeField, string>> = {
  who: "Choose who it is",
  clientSide: "Choose which side they speak for",
  name: "Enter their name",
  relation: "Say who they are, such as father of the groom",
  email: "Enter the email the invitation goes to",
  phone: "Enter their mobile: they sign in with a code sent to it",
};

const FIELDS: readonly RepresentativeField[] = [
  "who",
  "clientSide",
  "name",
  "relation",
  "email",
  "phone",
];

/** The field a detail's path stands for: the API calls the person chosen `contactId`. */
const fieldOf = (path: PropertyKey | undefined): RepresentativeField | undefined =>
  path === "contactId" ? "who" : FIELDS.find((field) => field === path);

export const EMPTY_DRAFT: RepresentativeDraft = {
  who: null,
  side: null,
  name: "",
  relation: "",
  email: "",
  phone: "",
};

/** The only side nobody speaks for, so there is nothing to choose; null while there are two. */
export const onlySide = (sides: readonly ClientSide[]): ClientSide | null =>
  sides.length === 1 ? (sides[0] ?? null) : null;

/**
 * The side a relation speaks for, where it says so; null when it does not, or that side is taken.
 *
 * @example
 * sideOfRelation("Father of the groom", ["bride", "groom"]); // "groom"
 */
export function sideOfRelation(relation: string, sides: readonly ClientSide[]): ClientSide | null {
  const words = relation.toLowerCase();
  // "Bridegroom" has both words in it.
  const said = words.includes("groom") ? "groom" : words.includes("bride") ? "bride" : null;
  return said !== null && sides.includes(said) ? said : null;
}

/** The draft with someone chosen, and the side their relation says, while that is still open. */
export function withPerson(
  draft: RepresentativeDraft,
  who: WeddingFamilyOption | typeof SOMEONE_NEW,
  sides: readonly ClientSide[],
): RepresentativeDraft {
  const said = who === SOMEONE_NEW ? null : sideOfRelation(who.relation, sides);
  return { ...draft, who, side: said ?? draft.side };
}

/** What has to be typed for the person chosen: all of it for someone new, else what AMPM is missing. */
export function fieldsNeeded({ who }: RepresentativeDraft): {
  readonly identity: boolean;
  readonly email: boolean;
  readonly phone: boolean;
} {
  if (who === null) return { identity: false, email: false, phone: false };
  if (who === SOMEONE_NEW) return { identity: true, email: true, phone: true };
  const hasNoSignIn = who.signIn !== "active";
  return {
    identity: false,
    email: hasNoSignIn && who.email === null,
    phone: hasNoSignIn && who.phone === null,
  };
}

function requestOf(draft: RepresentativeDraft): object {
  const { who, side: clientSide, name, relation, email, phone } = draft;
  if (who === null) return { clientSide };
  if (who === SOMEONE_NEW) return { kind: SOMEONE_NEW, clientSide, name, relation, email, phone };
  const needs = fieldsNeeded(draft);
  return {
    kind: "contact",
    contactId: who.contactId,
    clientSide,
    ...(needs.email ? { email } : {}),
    ...(needs.phone ? { phone } : {}),
  };
}

export type BuiltRepresentative =
  | { readonly ok: true; readonly body: WeddingRepresentativeAddInput }
  | { readonly ok: false; readonly errors: RepresentativeErrors };

/** The request, or one message for each field that stops it. */
export function representativeRequest(draft: RepresentativeDraft): BuiltRepresentative {
  const errors: Partial<Record<RepresentativeField, string>> = {};
  if (draft.who === null) errors.who = MESSAGES.who;
  if (draft.side === null) errors.clientSide = MESSAGES.clientSide;
  const parsed = weddingRepresentativeAddRequest.safeParse(requestOf(draft));
  if (parsed.success) return { ok: true, body: parsed.data };
  for (const { path } of parsed.error.issues) {
    const field = fieldOf(path[0]);
    if (field) errors[field] = MESSAGES[field];
  }
  return { ok: false, errors };
}

/** What a refusal says of each field, so it is read beside it; null when it is about none of them. */
export function refusedFields(error: unknown): RepresentativeErrors | null {
  if (!isAppError(error) || error.code !== "validation_failed") return null;
  const errors: Partial<Record<RepresentativeField, string>> = {};
  for (const { path, message } of error.details ?? []) {
    const field = fieldOf(path);
    if (field) errors[field] = message;
  }
  return Object.keys(errors).length > 0 ? errors : null;
}
