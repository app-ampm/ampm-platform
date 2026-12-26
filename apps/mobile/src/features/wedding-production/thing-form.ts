import {
  CLOCK_TIME,
  indiaClock,
  indiaDay,
  indiaMoment,
  isIsoDate,
  QUANTITY_MOST,
  type FunctionProduction,
  type ProductionCategory,
  type ProductionItem,
  type ProductionItemCreateInput,
  type ProductionItemUpdateRequest,
  type WeddingProduction,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import {
  changedEntries,
  numberOrNull,
  textOrNull,
  withoutNul,
} from "@/features/hotels-admin/hotel-form-fields";
import { chosenVendor, NO_VENDOR } from "@/features/wedding-day/vendor-choice";

/* What the form for a thing a stage needs holds and sends (TW-64, D-405). Its time is India's. No fetching. */

/** Nobody sees to it yet, or it stands behind no check: choices like the others. */
export const NOBODY = "nobody";
export const NO_CHECK = "none";

export interface ThingDraft {
  readonly category: ProductionCategory;
  readonly description: string;
  readonly quantity: string;
  readonly owner: string;
  readonly vendor: string;
  readonly check: string;
  readonly day: string;
  readonly time: string;
  readonly notes: string;
}

export const THING_LABELS = {
  description: "What it is",
  quantity: "How many",
  day: "Working by",
  time: "Time",
} as const;
export type ThingField = keyof typeof THING_LABELS;
export const THING_FIELD_ORDER = Object.keys(THING_LABELS) as readonly ThingField[];
export type ThingErrors = Readonly<Record<ThingField, string | undefined>>;

const NEW: ThingDraft = {
  category: "sound",
  description: "",
  quantity: "1",
  owner: NOBODY,
  vendor: NO_VENDOR,
  check: NO_CHECK,
  day: "",
  time: "",
  notes: "",
};
/** The time a day is meant by when nobody types one: midday, before the evening's rehearsals. */
const MIDDAY = "12:00";

export function draftFromThing(item: ProductionItem | null): ThingDraft {
  if (!item) return NEW;
  const { readyBy } = item;
  return {
    category: item.category,
    description: item.description,
    quantity: String(item.quantity),
    owner: item.owner?.id ?? NOBODY,
    vendor: item.vendor?.optionId ?? NO_VENDOR,
    check: item.checkId ?? NO_CHECK,
    day: readyBy ? indiaDay(new Date(readyBy)) : "",
    time: readyBy ? indiaClock(readyBy) : "",
    notes: item.notes ?? "",
  };
}

/** Who may see to it: the wedding's people, whoever has it now, or nobody yet. */
export function personOptions(
  people: WeddingProduction["people"],
  now: ProductionItem["owner"],
): readonly SelectOption<string>[] {
  const isGone = now !== null && !people.some(({ id }) => id === now.id);
  return [
    { value: NOBODY, label: "Nobody yet" },
    ...people.map(({ id, name }) => ({ value: id, label: name })),
    ...(isGone ? [{ value: now.id, label: now.name }] : []),
  ];
}

/** The checks of its function; one that is tested ticks the check it stands behind. */
export const checkOptions = (
  checks: FunctionProduction["checks"],
): readonly SelectOption<string>[] => [
  { value: NO_CHECK, label: "No check" },
  ...checks.map(({ id, title }) => ({ value: id, label: title })),
];

function quantityFault(text: string): string | undefined {
  const count = numberOrNull(text);
  if (count === null || !Number.isInteger(count) || count < 1) return "Enter how many, such as 4";
  return count > QUANTITY_MOST ? `${QUANTITY_MOST} at most` : undefined;
}

export function thingErrors({ description, quantity, day, time }: ThingDraft): ThingErrors {
  const hasDay = day.trim() !== "";
  return {
    description: withoutNul(description).trim() === "" ? "Say what it is" : undefined,
    quantity: quantityFault(quantity),
    day: (hasDay ? !isIsoDate(day) : time.trim() !== "") ? "Choose the day" : undefined,
    time: time.trim() === "" || CLOCK_TIME.test(time) ? undefined : "Enter a time, such as 17:00",
  };
}

/** What a new thing sends, once the draft has passed its checks. */
export const thingBody = (draft: ThingDraft): Omit<ProductionItemCreateInput, "functionId"> => ({
  category: draft.category,
  description: withoutNul(draft.description).trim(),
  quantity: numberOrNull(draft.quantity) ?? 1,
  ownerId: draft.owner === NOBODY ? null : draft.owner,
  vendorOptionId: chosenVendor(draft.vendor),
  checkId: draft.check === NO_CHECK ? null : draft.check,
  readyBy: draft.day.trim()
    ? indiaMoment(draft.day, draft.time.trim() === "" ? MIDDAY : draft.time).toISOString()
    : null,
  notes: textOrNull(withoutNul(draft.notes)),
});

/** Only what an edit changed. */
export const thingChanges = (draft: ThingDraft, opened: ThingDraft): ProductionItemUpdateRequest =>
  changedEntries(thingBody(draft), thingBody(opened));
