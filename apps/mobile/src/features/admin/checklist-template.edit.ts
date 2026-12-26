import { capitalised, type ChecklistTemplateItem } from "@ampm/core";

import { withoutNul } from "@/features/hotels-admin/hotel-form-fields";

/* AMPM's own checks before a function, as they are written and read under Settings (TW-74, D-404). No fetching. */

const HOUR = 60;
const DAY = 24 * HOUR;
/** Half a year, as the server has it. */
const MOST_MINUTES = 180 * DAY;

/** How long before the function a check is due is typed in one of these. */
export type BeforeUnit = "minutes" | "hours" | "days" | "none";

const MINUTES_IN = { minutes: 1, hours: HOUR, days: DAY } as const;

export const UNIT_OPTIONS = [
  { value: "days", label: "Days before" },
  { value: "hours", label: "Hours before" },
  { value: "minutes", label: "Minutes before" },
  { value: "none", label: "No set time" },
] as const satisfies readonly { readonly value: BeforeUnit; readonly label: string }[];

export interface TemplateDraft {
  readonly title: string;
  readonly isRequired: boolean;
  /** Who sees to it when that is never one of AMPM's own; empty otherwise. */
  readonly ownerName: string;
  readonly count: string;
  readonly unit: BeforeUnit;
}

/** The biggest unit that says it whole: 2880 minutes are two days, 90 stay minutes. */
function inUnits(minutes: number | null): Pick<TemplateDraft, "count" | "unit"> {
  if (minutes === null) return { count: "", unit: "none" };
  if (minutes >= DAY && minutes % DAY === 0) return { count: String(minutes / DAY), unit: "days" };
  if (minutes >= HOUR && minutes % HOUR === 0) {
    return { count: String(minutes / HOUR), unit: "hours" };
  }
  return { count: String(minutes), unit: "minutes" };
}

export function draftFromItem(item: ChecklistTemplateItem | null): TemplateDraft {
  if (!item) return { title: "", isRequired: true, ownerName: "", count: "1", unit: "days" };
  const { title, isRequired, ownerName, minutesBefore } = item;
  return { title, isRequired, ownerName: ownerName ?? "", ...inUnits(minutesBefore) };
}

/** The minutes a draft says; undefined when what is typed is no whole number in reach. */
function minutesOf({ count, unit }: TemplateDraft): number | null | undefined {
  if (unit === "none") return null;
  if (!/^\d{1,6}$/.test(count.trim())) return undefined;
  const minutes = Number(count) * MINUTES_IN[unit];
  return minutes <= MOST_MINUTES ? minutes : undefined;
}

export type TemplateErrors = Readonly<Record<"title" | "count", string | undefined>>;

/** What is wrong with a draft; `others` are the names the list has already. */
export function templateErrors(draft: TemplateDraft, others: readonly string[]): TemplateErrors {
  const title = withoutNul(draft.title).trim();
  const isTwin = others.some((other) => other.toLowerCase() === title.toLowerCase());
  return {
    title: title === "" ? "Say what is checked" : isTwin ? "It is on the list already" : undefined,
    count: minutesOf(draft) === undefined ? "Enter a whole number, up to 180 days" : undefined,
  };
}

/** The line a draft without faults makes. */
export function itemFromDraft(draft: TemplateDraft): ChecklistTemplateItem {
  const ownerName = withoutNul(draft.ownerName).trim();
  return {
    title: withoutNul(draft.title).trim(),
    isRequired: draft.isRequired,
    ownerName: ownerName === "" ? null : ownerName,
    minutesBefore: minutesOf(draft) ?? null,
  };
}

/** "2 days before", "90 minutes before", "at the start". */
export function beforeWords(minutes: number | null): string {
  if (minutes === null) return "no set time";
  if (minutes === 0) return "at the start";
  const { count, unit } = inUnits(minutes);
  return `${count} ${count === "1" ? unit.slice(0, -1) : unit} before`;
}

/** The quieter line of a check: "2 days before. Hotel. Not a must". */
export const templateDetail = (item: ChecklistTemplateItem): string =>
  [
    capitalised(beforeWords(item.minutesBefore)),
    item.ownerName,
    item.isRequired ? null : "Not a must",
  ]
    .filter((part) => part !== null)
    .join(". ");
