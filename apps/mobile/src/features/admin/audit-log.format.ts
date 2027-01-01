import {
  capitalised,
  formatMoment,
  listInWords,
  type AuditActionName,
  type AuditActorType,
  type AuditEventView,
} from "@ampm/core";

/*
 * The words of the history page (Admin-History): what somebody did, as a short sentence made from the
 * action and the kind of record, who it was, and which of the record's details changed. No fetching, no
 * rules.
 */

// A moment in full ("5 Nov 2026, 18:02"), for the sheet; the pages of settings share it.
export { formatMoment };

const DID: Record<AuditActionName, string> = {
  create: "Added",
  update: "Changed",
  delete: "Removed",
  approve: "Approved",
  share: "Shared",
  export: "Downloaded",
  restricted_read: "Opened",
};

/** The kinds of record whose own name would puzzle a reader; the rest read as they are written. */
const RECORD_WORDS: Record<string, string> = {
  user: "person’s account",
  user_role: "person’s role",
  staff_user: "colleague’s account",
  client_account: "client account",
  legal_acceptance: "yes to the terms",
  payment_ledger: "list of payments",
  configuration: "rule",
  retention_proposal: "clean-up",
  provider_keys: "provider’s keys",
  update_job: "request for an update",
  rsvp_token: "link for guests",
  audit_event: "history",
};

/** "a lead", "an enquiry", from the record's stored name. */
function aRecord(entityType: string): string {
  const words = RECORD_WORDS[entityType] ?? entityType.replace(/[._-]+/g, " ").toLowerCase();
  return `${/^[aeiou]/.test(words) ? "an" : "a"} ${words}`;
}

export type Snapshot = Readonly<Record<string, unknown>>;

export function isSnapshot(value: unknown): value is Snapshot {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Why a session ended when its own person ended it; for any other reason, a colleague did. */
const OWN_SIGN_OUTS: readonly unknown[] = [
  undefined,
  "signed_out",
  "password_reset",
  "too_many_wrong_codes",
];

/** Pausing an account or changing a role signs somebody else out: not "Signed out" beside your name. */
function sessionDeed({ action, after }: Pick<AuditEventView, "action" | "after">): string {
  if (action === "create") return "Signed in";
  const reason = isSnapshot(after) ? after.revokedReason : undefined;
  return OWN_SIGN_OUTS.includes(reason) ? "Signed out" : "Signed someone out";
}

/** What they did: "Changed a lead", "Signed in". */
export function auditDeed(
  event: Pick<AuditEventView, "action" | "entityType"> & Partial<Pick<AuditEventView, "after">>,
): string {
  if (event.entityType === "session") {
    return sessionDeed({ action: event.action, after: event.after });
  }
  return `${DID[event.action]} ${aRecord(event.entityType)}`;
}

/** People by their id, for the names of the team; anyone else is a client. */
export interface AuditPeople {
  /** The reader's own id: "You". */
  readonly me: string | undefined;
  readonly names: ReadonlyMap<string, string>;
}

const ACTOR_WORDS: Record<AuditActorType, string> = {
  user: "Someone with an account",
  guest_token: "A guest",
  system: "AMPM, by itself",
};

/** Who did it: "You", a colleague by name, or what kind of visitor it was. */
export function auditWho(
  event: Pick<AuditEventView, "actorType" | "actorUserId">,
  people: AuditPeople,
): string {
  const id = event.actorUserId;
  if (id && id === people.me) return "You";
  return (id && people.names.get(id)) || ACTOR_WORDS[event.actorType];
}

/** The way from one event to all that its person did. */
export const personWords = (userId: string, { me }: AuditPeople): string =>
  userId === me ? "See everything you did" : "See everything they did";

/** The filter's choice for everyone; a person's own choice is their id. */
export const ANYONE = "anyone";

export interface AuditPersonOption {
  readonly value: string;
  readonly label: string;
}

/**
 * Whose history can be looked at: everyone, the reader, then the team by name. Someone picked from a line
 * of the history who is not on the team now (a client, a colleague who left) is kept as a choice, so the
 * field never shows as empty while it narrows the list.
 */
export function auditPersonOptions(
  people: AuditPeople,
  picked: string | null,
): readonly AuditPersonOption[] {
  const team = [...people.names]
    .filter(([id]) => id !== people.me)
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const isKnown = picked === null || picked === people.me || people.names.has(picked);
  return [
    { value: ANYONE, label: "Anyone" },
    ...(people.me ? [{ value: people.me, label: "You" }] : []),
    ...(isKnown ? [] : [{ value: picked, label: "The person you picked" }]),
    ...team,
  ];
}

/**
 * A stored name in words: "wedding_date" and "weddingDate" are both "wedding date", and "expiresAt" is "expires", as the
 * day stands beside it.
 */
export function inWords(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[._-]+/g, " ")
    .toLowerCase()
    .replace(/(?<=\w) at$/, "");
}

/** The details named in the table before the rest are only counted. */
const NAMED_DETAILS = 2;

/** The names of the details that are not the same on both sides. */
export const changedKeys = (before: Snapshot, after: Snapshot): readonly string[] =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  );

/** Where a record keeps no values, only which of them changed: the names it wrote down. */
export function namedChanges(after: unknown): readonly string[] {
  const names = isSnapshot(after) ? after.changedFields : undefined;
  return Array.isArray(names) ? names.filter((name) => typeof name === "string") : [];
}

/** Which details a change touched: "Status", "Owner and status", "Owner, status and 3 more". */
export function auditChanged(event: Pick<AuditEventView, "before" | "after">): string | null {
  const { before, after } = event;
  const isCompared = isSnapshot(before) && isSnapshot(after);
  const keys = isCompared ? changedKeys(before, after) : namedChanges(after);
  if (keys.length === 0) return null;
  const more = keys.length - NAMED_DETAILS;
  const named = (more > 0 ? keys.slice(0, NAMED_DETAILS) : keys).map(inWords);
  return capitalised(listInWords(more > 0 ? [...named, `${more} more`] : named));
}

/** The ways to look at the history: everything, one kind of deed, or who signed in. */
export type AuditView = AuditActionName | "everything" | "signing_in";

export const AUDIT_VIEWS: readonly { readonly view: AuditView; readonly label: string }[] = [
  { view: "everything", label: "Everything" },
  { view: "create", label: "Added" },
  { view: "update", label: "Changed" },
  { view: "delete", label: "Removed" },
  { view: "approve", label: "Approved" },
  { view: "share", label: "Shared" },
  { view: "export", label: "Downloads" },
  { view: "restricted_read", label: "Private details" },
  { view: "signing_in", label: "Signing in" },
];

/** What a view asks the server for: an action, or the sessions. */
export function auditViewFilter(view: AuditView): {
  readonly action?: AuditActionName;
  readonly entityType?: string;
} {
  if (view === "everything") return {};
  return view === "signing_in" ? { entityType: "session" } : { action: view };
}

/** What a screen reader hears for a row: who, what they did and when. */
export function auditEventSummary(event: AuditEventView, people: AuditPeople): string {
  const deed = auditDeed(event);
  return `${auditWho(event, people)}: ${deed.charAt(0).toLowerCase()}${deed.slice(1)}, ${formatMoment(
    event.occurredAt,
  )}`;
}
