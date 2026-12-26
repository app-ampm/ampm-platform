import {
  incidentWords,
  type DayContact,
  type Incident,
  type IncidentCategory,
  type IncidentCreateInput,
  type IncidentHolderSent,
  type IncidentSeverity,
  type IncidentUpdateRequest,
  type WeddingIncidents,
} from "@ampm/core";
import { indiaClock, isIncidentSerious } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import {
  draftFromHolder,
  holderNameFault,
  holderSent,
  NOBODY,
  SOMEBODY_ELSE,
  type HolderDraft,
} from "@/features/wedding-day/holder-draft";
import { chosenFunction, functionToday, NO_FUNCTION } from "@/features/wedding-day/place-choice";

/*
 * What the forms about an incident hold and send (TW-75, D-411). A report is typed in one go; its first sentence names it.
 * No fetching.
 */

/** Who has it, with a number for somebody who isn't AMPM's. */
export interface WhoDraft extends HolderDraft {
  readonly ownerPhone: string;
}

export interface ReportDraft extends WhoDraft {
  readonly category: IncidentCategory | null;
  readonly severity: IncidentSeverity;
  readonly text: string;
  readonly place: string;
}

export const REPORT_LABELS = {
  category: "What is it about?",
  text: "What happened?",
  ownerName: "Their name",
  ownerPhone: "Their number",
} as const;
export type ReportField = keyof typeof REPORT_LABELS;
export const REPORT_FIELD_ORDER = Object.keys(REPORT_LABELS) as readonly ReportField[];
export type ReportErrors = Readonly<Record<ReportField, string | undefined>>;

/** A report starts at the function that is on; `null` while its sheet is closed. */
export const freshReport = (functions: WeddingIncidents["functions"] | null): ReportDraft => ({
  category: null,
  severity: "medium",
  text: "",
  place: functionToday(functions ?? [], new Date())?.id ?? NO_FUNCTION,
  ...draftFromHolder(null),
  ownerPhone: "",
});

/** As the server reads a number: digits, with a plus, spaces and dashes. */
const PHONE = /^\+?[\d][\d\s-]{4,30}$/;

const phoneFault = ({ owner, ownerPhone }: WhoDraft): string | undefined =>
  owner !== SOMEBODY_ELSE || ownerPhone.trim() === "" || PHONE.test(ownerPhone.trim())
    ? undefined
    : "Enter a number, such as +91 98123 45678";

const CHOOSE_WHAT = "Choose what it is about";

export const reportErrors = (draft: ReportDraft): ReportErrors => ({
  category: draft.category === null ? CHOOSE_WHAT : undefined,
  text: withoutNul(draft.text).trim() === "" ? "Say what happened" : undefined,
  ownerName: holderNameFault(draft),
  ownerPhone: phoneFault(draft),
});

/** Whose it is, as it is sent; null for nobody's yet. */
export function whoSent(draft: WhoDraft): IncidentHolderSent | null {
  const sent = holderSent(draft);
  return sent && "name" in sent ? { ...sent, phone: textOrNull(draft.ownerPhone) } : sent;
}

/** What a report sends, once the draft has passed its checks. */
export const reportBody = (
  draft: ReportDraft & { readonly category: IncidentCategory },
): IncidentCreateInput => ({
  functionId: chosenFunction(draft.place),
  category: draft.category,
  severity: draft.severity,
  ...incidentWords(withoutNul(draft.text)),
  holder: whoSent(draft),
});

/** What one says already, to change it. */
export interface SaidDraft {
  readonly category: IncidentCategory;
  readonly severity: IncidentSeverity;
  readonly title: string;
  readonly description: string;
  readonly place: string;
  readonly isShownToFamily: boolean;
}

export const draftFromIncident = (incident: Incident | null): SaidDraft => ({
  category: incident?.category ?? "other",
  severity: incident?.severity ?? "medium",
  title: incident?.title ?? "",
  description: incident?.description ?? "",
  place: incident?.functionId ?? NO_FUNCTION,
  isShownToFamily: incident?.isShownToFamily ?? false,
});

const saidBody = ({ place, title, description, ...plain }: SaidDraft) => ({
  ...plain,
  title: withoutNul(title).trim(),
  description: textOrNull(withoutNul(description)),
  functionId: chosenFunction(place),
});

/** Only what was changed of it. */
export const saidEdits = (draft: SaidDraft, incident: Incident): IncidentUpdateRequest =>
  changedEntries(saidBody(draft), saidBody(draftFromIncident(incident)));

/* Who has it, and when they look at it again. */

/** Leave the time it has. */
const KEEP = "keep";
const NOT_SAID = "none";
const MINUTES = [5, 10, 15, 30, 60] as const;
const MINUTE_MS = 60_000;

export interface GiveDraft extends WhoDraft {
  /** `KEEP`, `NOT_SAID`, or in how many minutes. */
  readonly next: string;
}

export const draftFromGiving = (incident: Incident | null): GiveDraft => {
  const holder = incident?.holder ?? null;
  // A serious one that nobody said a time for is looked at again within the quarter of an hour.
  const fresh = incident && isIncidentSerious(incident.severity) ? "15" : NOT_SAID;
  return {
    ...draftFromHolder(holder),
    ownerPhone: holder?.userId === null ? (holder.phone ?? "") : "",
    next: incident?.nextCheckAt ? KEEP : fresh,
  };
};

export const nextOptions = (nextCheckAt: string | null): readonly SelectOption<string>[] => [
  ...(nextCheckAt ? [{ value: KEEP, label: `At ${indiaClock(nextCheckAt)}, as it is` }] : []),
  ...MINUTES.map((minutes) => ({ value: String(minutes), label: `In ${minutes} minutes` })),
  { value: NOT_SAID, label: "No time set" },
];

/** When they look at it again, as it is sent. */
export function nextSent(next: string, nextCheckAt: string | null, now: Date): string | null {
  if (next === KEEP) return nextCheckAt;
  if (next === NOT_SAID) return null;
  return new Date(now.getTime() + Number(next) * MINUTE_MS).toISOString();
}

export const GIVE_LABELS = {
  owner: "Who sees to it",
  ownerName: "Their name",
  ownerPhone: "Their number",
} as const;
export type GiveField = keyof typeof GIVE_LABELS;
export const GIVE_FIELD_ORDER = Object.keys(GIVE_LABELS) as readonly GiveField[];
export type GiveErrors = Readonly<Record<GiveField, string | undefined>>;

export const giveErrors = (draft: GiveDraft): GiveErrors => ({
  owner: draft.owner === NOBODY ? "Choose who sees to it" : undefined,
  ownerName: holderNameFault(draft),
  ownerPhone: phoneFault(draft),
});

/** Everybody one may be given to: the wedding's people, then the Super Admins who aren't on it. */
export function everybody({ people, seniors }: WeddingIncidents): readonly DayContact[] {
  const known = new Set(people.map(({ id }) => id));
  return [...people, ...seniors.filter(({ id }) => !known.has(id))];
}
