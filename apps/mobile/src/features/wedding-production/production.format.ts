import {
  formatAmount,
  indiaClock,
  indiaDay,
  internalAmount,
  type ArtistBooking,
  type ArtistStatus,
  type FunctionProduction,
  type Money,
  type ProductionCategory,
  type ProductionItem,
  type ProductionStatus,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import {
  dueMoment,
  momentWords,
  type StandingLook,
} from "@/features/wedding-readiness/readiness.format";

/* The words of who performs and what a stage needs (TW-64, D-405). No fetching. */

export const ACT_LOOKS: Readonly<Record<ArtistStatus, StandingLook>> = {
  enquiry: { label: "No one yet", tone: "danger", icon: "alert-circle" },
  held: { label: "Held", tone: "info", icon: "alert-circle" },
  confirmed: { label: "Booked", tone: "success", icon: "check-circle" },
  performed: { label: "Performed", tone: "neutral", icon: "check" },
  cancelled: { label: "Called off", tone: "neutral", icon: "x-circle" },
};

export const THING_LOOKS: Readonly<Record<ProductionStatus, StandingLook>> = {
  planned: { label: "To order", tone: "info", icon: "alert-circle" },
  ordered: { label: "Ordered", tone: "info", icon: "clipboard" },
  delivered: { label: "Delivered", tone: "info", icon: "truck" },
  installed: { label: "Up", tone: "info", icon: "package" },
  tested: { label: "Tested", tone: "success", icon: "check-circle" },
  struck: { label: "Taken down", tone: "neutral", icon: "check" },
};

/** The step a thing takes next, as its button reads; nothing follows on from tested by itself. */
export const NEXT_STEPS: Readonly<
  Partial<Record<ProductionStatus, { readonly status: ProductionStatus; readonly label: string }>>
> = {
  planned: { status: "ordered", label: "It is ordered" },
  ordered: { status: "delivered", label: "It is here" },
  delivered: { status: "installed", label: "It is up" },
  installed: { status: "tested", label: "It is tested" },
};

export const KIND_LABELS: Readonly<Record<ProductionCategory, string>> = {
  stage: "Stage",
  sound: "Sound",
  lighting: "Lights",
  power: "Power",
  led: "LED wall",
  tent: "Tent",
  props: "Props",
  sfx: "Effects",
  other: "Something else",
};

const optionsOf = <T extends string>(
  looks: Readonly<Record<T, { readonly label: string }>>,
  labels: Partial<Readonly<Record<T, string>>> = {},
): readonly SelectOption<T>[] =>
  (Object.keys(looks) as T[]).map((value) => ({
    value,
    label: labels[value] ?? looks[value].label,
  }));

/** Where an act may stand. An act with somebody on it is asked about, not without anybody. */
export const ACT_STANDINGS = optionsOf<ArtistStatus>(ACT_LOOKS, { enquiry: "Still being asked" });
export const THING_STANDINGS = optionsOf<ProductionStatus>(THING_LOOKS);
export const KIND_OPTIONS: readonly SelectOption<ProductionCategory>[] = (
  Object.keys(KIND_LABELS) as ProductionCategory[]
).map((value) => ({ value, label: KIND_LABELS[value] }));

/** How an act stands: one that is only being asked says so once somebody is named. */
export const actLook = ({ status, artistName, vendor }: ArtistBooking): StandingLook =>
  status === "enquiry" && (artistName !== null || vendor !== null)
    ? { label: "Asked", tone: "info", icon: "alert-circle" }
    : ACT_LOOKS[status];

/** Who performs: the artist, by whom they come, or that nobody is found yet. */
export function actWho({ artistName, vendor }: ArtistBooking): string {
  if (artistName && vendor) return `${artistName}, through ${vendor.name}`;
  return artistName ?? vendor?.name ?? "Nobody yet";
}

/** "22:30 to 23:45"; with its day where that is not the function's own. */
export function actWhen(
  { startsAt, endsAt }: Pick<ArtistBooking, "startsAt" | "endsAt">,
  functionDate: string,
  now: Date,
): string | null {
  if (!startsAt) return null;
  const from =
    indiaDay(new Date(startsAt)) === functionDate ? indiaClock(startsAt) : dueMoment(startsAt, now);
  return endsAt ? `${from} to ${indiaClock(endsAt)}` : `From ${from}`;
}

/** "4 × Cordless microphones", where no column says how many; one of a thing has no number. */
export const thingName = ({ description, quantity }: ProductionItem): string =>
  quantity === 1 ? description : `${quantity} × ${description}`;

/** Whether a thing should have been tested by now. */
export const isLateThing = ({ status, readyBy }: ProductionItem, now: Date): boolean =>
  readyBy !== null &&
  status !== "tested" &&
  status !== "struck" &&
  Date.parse(readyBy) < now.getTime();

/** What kind of thing it is, and by when it works: "Sound, by 13 February, 16:00". */
export function thingKind(item: ProductionItem, now: Date): string {
  const { category, readyBy } = item;
  const by = readyBy
    ? `${isLateThing(item, now) ? "was due" : "by"} ${momentWords(readyBy, now)}`
    : null;
  return [KIND_LABELS[category], by].filter(Boolean).join(", ");
}

/** Who sees to a thing, "You" for the reader's own; null while nobody does. */
export const thingOwner = ({ owner }: ProductionItem, readerId?: string): string | null =>
  owner && owner.id === readerId ? "You" : (owner?.name ?? null);

/** Where a thing is, and that it is late before that: the marks at the end of its row. */
export function thingMarks(item: ProductionItem, now: Date): readonly StandingLook[] {
  const look = THING_LOOKS[item.status];
  if (!isLateThing(item, now)) return [look];
  return [{ label: "Late", tone: "danger", icon: "alert-circle" }, look];
}

const counted = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

/** Over a function's part: "3 of 4 acts booked. 1 of 6 things tested." Only what there is. */
export function functionStanding({ artists, items }: FunctionProduction): string {
  const coming = artists.filter(({ status }) => status !== "cancelled");
  const booked = coming.filter(({ status }) => status === "confirmed" || status === "performed");
  const needed = items.filter(({ status }) => status !== "struck");
  const tested = needed.filter(({ status }) => status === "tested");
  return [
    coming.length > 0
      ? `${booked.length} of ${counted(coming.length, "act", "acts")} booked.`
      : null,
    needed.length > 0
      ? `${tested.length} of ${counted(needed.length, "thing", "things")} tested.`
      : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Over the whole page: how many acts still have nobody. */
export function productionWords(functions: readonly FunctionProduction[]): string {
  const acts = functions.flatMap(({ artists }) => artists);
  const open = acts.filter((act) => actLook(act) === ACT_LOOKS.enquiry).length;
  if (acts.length === 0) return "Who performs, what they need, and when they can test it.";
  if (open === 0) return `${counted(acts.length, "act", "acts")}, each with somebody on it.`;
  return `${counted(open, "act still has", "acts still have")} nobody.`;
}

/** Whether somebody has something to see to at a function: an act with nobody, a thing that should work by now. */
export const isWaiting = ({ artists, items }: FunctionProduction, now: Date): boolean =>
  artists.some((act) => actLook(act) === ACT_LOOKS.enquiry) ||
  items.some((item) => isLateThing(item, now));

/** The function the page opens on: the first where somebody is waited for, or else the first with anything on it. */
export const firstOfProduction = (
  functions: readonly FunctionProduction[],
  now: Date,
): string | undefined =>
  (
    functions.find((entry) => isWaiting(entry, now)) ??
    functions.find(({ artists, items }) => artists.length + items.length > 0) ??
    functions[0]
  )?.function.id;

/** RESTRICTED-FINANCE: what AMPM pays an act, for an `InternalPanel` alone. */
export const feeWords = (fee: Money): string =>
  formatAmount(internalAmount(fee.minor, fee.currency));
