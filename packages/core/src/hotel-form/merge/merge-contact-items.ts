import { canonicalJson } from "../../canonical-json";
import { canonicalFieldValue, type HotelFieldKind } from "../../hotel-change-set";
import { matchContact } from "../../hotel-row-match";
import type { HotelFormContactRow } from "../../schemas/hotel-form-sections";
import type {
  HotelMergeDecision,
  HotelMergeDecisionEntry,
  HotelMergeItem,
} from "../../schemas/hotel-form-merge";
import { checkOurs, oursParts, type OursCheck } from "./merge-ours";
import { liveDecision, type MergeContact, type MergeInput } from "./merge-types";

/*
 * The review's contact items (plan §4.6 "Contacts on an existing hotel are identity decisions"): each
 * contact the hotel named, matched to the hotel's live contacts by email, then E.164 phone, then name.
 * Changing an existing contact's phone or email, or making a new primary on an existing hotel, needs its
 * own decision and a recorded out-of-band confirmation of the value; a new hotel's contacts follow the
 * lighter rule. A merge never deletes a contact.
 */

/** A contact's values as compared and shown. */
export interface MergeContactValue {
  readonly name: string | null;
  readonly roleTitle: string | null;
  readonly phone: string | null;
  readonly email: string | null;
}

const CONTACT_KEYS = ["name", "roleTitle", "phone", "email"] as const;

const CONTACT_KINDS: Readonly<Record<keyof MergeContactValue, HotelFieldKind>> = {
  name: "text",
  roleTitle: "text",
  phone: "phone",
  email: "email",
};

function textOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/** A contact as the review compares it: each value normalised by its kind, a blank as null. */
export function contactValue(contact: {
  readonly name?: string | null | undefined;
  readonly roleTitle?: string | null | undefined;
  readonly phone?: string | null | undefined;
  readonly email?: string | null | undefined;
}): MergeContactValue {
  return {
    name: textOrNull(canonicalFieldValue(contact.name, CONTACT_KINDS.name)),
    roleTitle: textOrNull(canonicalFieldValue(contact.roleTitle, CONTACT_KINDS.roleTitle)),
    phone: textOrNull(canonicalFieldValue(contact.phone, CONTACT_KINDS.phone)),
    email: textOrNull(canonicalFieldValue(contact.email, CONTACT_KINDS.email)),
  };
}

/** Whether taking the hotel's values would change the stored contact's phone or email. */
export function changesChannel(stored: MergeContactValue, incoming: MergeContactValue): boolean {
  const differs = (key: "phone" | "email") =>
    incoming[key] !== null && incoming[key] !== stored[key];
  return differs("phone") || differs("email");
}

/** Whether taking the hotel's values would change anything (a blank never clears). */
function changesAnything(stored: MergeContactValue, incoming: MergeContactValue): boolean {
  return CONTACT_KEYS.some((key) => incoming[key] !== null && incoming[key] !== stored[key]);
}

/** The contact a decision writes over: the one matched, or the one chosen among an ambiguous match. */
export function targetOf(
  decision: HotelMergeDecisionEntry | null,
  candidates: readonly MergeContact[],
): MergeContact | null {
  if (candidates.length === 1) return candidates[0] ?? null;
  return candidates.find((contact) => contact.id === decision?.contactId) ?? null;
}

interface Matched {
  readonly by: "email" | "phone" | "name" | null;
  readonly candidates: readonly MergeContact[];
}

function matchOf(contacts: readonly MergeContact[], row: HotelFormContactRow): Matched {
  const found = matchContact(contacts, { name: row.name, phone: row.phone, email: row.email });
  if (found.match === "none") return { by: null, candidates: [] };
  return found.match === "existing"
    ? { by: found.by, candidates: [found.contact] }
    : { by: found.by, candidates: found.contacts };
}

function optionsOf(matched: Matched, isSame: boolean): HotelMergeDecision[] {
  if (matched.candidates.length === 0) return ["create", "keep"];
  if (isSame) return [];
  return matched.candidates.length === 1 ? ["take", "keep"] : ["take", "create", "keep"];
}

function needsConfirmationOf(
  input: MergeInput,
  resolved: HotelMergeDecision | null,
  decision: HotelMergeDecisionEntry | null,
  stored: MergeContactValue | null,
  incoming: MergeContactValue,
): boolean {
  if (input.hotel === null || resolved === null || resolved === "keep") return false;
  if (decision?.makePrimary === true) return true;
  return resolved === "take" && stored !== null && changesChannel(stored, incoming);
}

/** What every contact item shares. */
const CONTACT_ITEM: Pick<
  HotelMergeItem,
  | "kind"
  | "section"
  | "field"
  | "audience"
  | "isEditOnly"
  | "flags"
  | "slot"
  | "suggestedVenueType"
  | "rowKey"
  | "isShowable"
> = {
  kind: "contact",
  section: "contact",
  field: null,
  audience: "internal",
  isEditOnly: false,
  flags: [],
  slot: null,
  suggestedVenueType: null,
  rowKey: null,
  isShowable: false,
};

/** The stored decision when it still holds, and names a contact for Use the hotel's. */
function decisionOf(
  input: MergeInput,
  key: string,
  valueHash: string,
  options: readonly HotelMergeDecision[],
  matched: Matched,
): HotelMergeDecisionEntry | null {
  const entry = liveDecision(input.draft.decisions[key], valueHash, options);
  return entry?.decision === "take" && targetOf(entry, matched.candidates) === null ? null : entry;
}

/**
 * AMPM's side of a contact: those it matches as they are now, and the primary when the decision replaces
 * it; with the decision that holds against it.
 */
function oursCheckOf(
  input: MergeInput,
  key: string,
  matched: Matched,
  stored: HotelMergeDecisionEntry | null,
): OursCheck {
  const primary = input.contacts.find((contact) => contact.isPrimary)?.id ?? null;
  const ours = {
    contacts: matched.candidates.map((contact) => ({ id: contact.id, ...contactValue(contact) })),
    primary: stored?.makePrimary === true ? primary : null,
  };
  return checkOurs(input, key, ours, stored);
}

function contactItem(
  row: HotelFormContactRow,
  index: number,
  input: MergeInput,
): HotelMergeItem | null {
  const incoming = contactValue({ ...row, roleTitle: row.role });
  if (incoming.name === null && incoming.phone === null && incoming.email === null) return null;
  const key = `contact:${index}`;
  const matched: Matched =
    input.hotel === null ? { by: null, candidates: [] } : matchOf(input.contacts, row);
  const only = matched.candidates.length === 1 ? (matched.candidates[0] ?? null) : null;
  const onlyValue = only === null ? null : contactValue(only);
  const isSame = onlyValue !== null && !changesAnything(onlyValue, incoming);
  const options = optionsOf(matched, isSame);
  const valueHash = input.hash(canonicalJson({ key, incoming }));
  const live = decisionOf(input, key, valueHash, options, matched);
  const offered = matched.candidates.length === 0 ? "create" : null;
  const parts = oursParts(oursCheckOf(input, key, matched, live), isSame, offered);
  const { decision, resolved } = parts;
  const target = targetOf(decision, matched.candidates);
  const stored = target === null ? null : contactValue(target);
  return {
    ...CONTACT_ITEM,
    key,
    current: onlyValue === null ? null : { ...onlyValue },
    incoming: { ...incoming },
    valueHash,
    isSame,
    isIdentity: input.hotel !== null,
    options,
    ...parts,
    match:
      matched.by === null ? null : { by: matched.by, ids: matched.candidates.map((c) => c.id) },
    needsConfirmation: needsConfirmationOf(input, resolved, decision, stored, incoming),
    isConfirmed: input.confirmations.some((c) => c.itemKey === key && c.valueHash === valueHash),
  };
}

/**
 * The contact items of a review, one per contact the hotel named (a blank row is none).
 *
 * @example
 * contactItems(input).filter((item) => item.needsConfirmation && !item.isConfirmed); // what blocks Apply
 */
export function contactItems(input: MergeInput): HotelMergeItem[] {
  const rows = input.answers.contact.answers.contacts ?? [];
  return rows.flatMap((row, index) => {
    const item = contactItem(row, index, input);
    return item === null ? [] : [item];
  });
}
