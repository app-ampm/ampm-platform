import type {
  GuestFunction,
  GuestImportCheck,
  GuestImportColumn,
  GuestImportField,
  GuestImportFile,
  GuestImportLookalike,
  GuestImportResult,
} from "@ampm/core";
import type { Href } from "expo-router";

import {
  asksOfBlanks,
  heldBack,
  LEAVE_OUT,
  type ColumnChoice,
  type ImportDraft,
  isMatched,
} from "./guest-import-form";
import { guestsWords, householdsWords, peopleWords } from "./guests.format";

/* What the import page says (Admin-GuestImport, TW-58, D-360). Pure words, no fetching. */

export const guestImportHref = (projectId: string | null): Href =>
  projectId ? { pathname: "/guests/import", params: { wedding: projectId } } : "/guests/import";

export const IMPORT_STEPS = [
  { key: "file", label: "Choose a file" },
  { key: "match", label: "Match columns" },
  { key: "fix", label: "Fix problems" },
  { key: "add", label: "Add them" },
] as const;
export type ImportStep = (typeof IMPORT_STEPS)[number]["key"];

export const stepNumber = (step: ImportStep): number =>
  IMPORT_STEPS.findIndex(({ key }) => key === step);

const FIELD_WORDS: Readonly<Record<Exclude<GuestImportField, "function">, string>> = {
  name: "Guest’s name",
  firstName: "First name",
  lastName: "Last name",
  salutation: "Mr, Mrs or another title",
  household: "Household",
  people: "How many people in all",
  side: "Bride’s or groom’s side",
  tier: "Group",
  relationToCouple: "How they know the couple",
  age: "Age",
  phone: "Mobile",
  whatsappNumber: "WhatsApp number",
  email: "Email",
  city: "City",
  country: "Country",
  dietaryPreference: "Food",
  functions: "Functions they are asked to",
  specialRequests: "What they ask for",
  allergiesText: "Allergies",
  accessibilityNeeds: "What helps them get about",
  internalNotes: "Note for the team",
};

export interface ColumnOption {
  readonly value: ColumnChoice;
  readonly label: string;
  readonly description?: string | undefined;
}

/** What this person may say a column is, with one choice for each function of the wedding. */
export function columnOptions({
  fields,
  functions,
}: Pick<GuestImportFile, "fields" | "functions">): ColumnOption[] {
  const own = fields.flatMap((field): ColumnOption[] =>
    field === "function" ? [] : [{ value: field, label: FIELD_WORDS[field] }],
  );
  const asked = functions.map(({ id, name }: GuestFunction): ColumnOption => ({
    value: `function:${id}`,
    label: `Comes to ${name}`,
    description: "Yes or no for each guest",
  }));
  return [
    { value: LEAVE_OUT, label: "Leave it out" },
    ...own,
    ...(fields.includes("function") ? asked : []),
  ];
}

/** "Kabir Sethi, blank"; never what is in a column few people may read. */
export function samplesWords({ kind, samples }: GuestImportColumn): string {
  if (kind !== "plain") return "Hidden";
  if (samples.every((sample) => sample === null)) return "Blank";
  return samples.map((sample) => sample ?? "blank").join(", ");
}

const AADHAAR = /a+dh?a+r|आधार/i;

/** Why a column of identity numbers has nothing to choose. */
export const neverTakenWords = (header: string): string =>
  `We never take ${AADHAAR.test(header) ? "Aadhaar" : "identity numbers"}. This column is left out.`;

export const fileWords = (name: string, { people }: Pick<GuestImportFile, "people">): string =>
  `${name}, ${peopleWords(people)}`;

export interface LookLine {
  readonly key: string;
  /** Whether it is as it should be, or something to look at. */
  readonly isSettled: boolean;
  readonly title: string;
  readonly detail?: string | undefined;
}

const are = (count: number, one: string, many: string): string =>
  count === 1 ? `1 ${one}` : `${count} ${many}`;

function namesLine(people: number, check: GuestImportCheck): LookLine {
  const missing = check.leftOut - heldBack(check);
  if (missing === 0) {
    const title = people === 1 ? "A name in the one row" : `Names in all ${people} rows`;
    return { key: "names", isSettled: true, title };
  }
  return {
    key: "names",
    isSettled: false,
    title: `${are(missing, "row", "rows")} can’t be added yet`,
    detail: "Something is missing. You’ll see it in the next step.",
  };
}

function phonesLine({ guests, withPhone }: GuestImportCheck): LookLine {
  const others = guests - withPhone;
  return {
    key: "phones",
    isSettled: others === 0,
    title: `Mobiles for ${withPhone} of ${guests}`,
    detail: others === 0 ? undefined : "We reach the others through their household.",
  };
}

function householdsLine(check: GuestImportCheck, draft: ImportDraft): LookLine {
  const { households, largest, blankHouseholds } = check;
  const isGrouped = isMatched(draft, "household");
  if (asksOfBlanks(draft, check)) {
    return {
      key: "households",
      isSettled: false,
      title: `${are(blankHouseholds, "person has", "people have")} no household written`,
      detail: "Say where they belong, under “All of them”.",
    };
  }
  return {
    key: "households",
    isSettled: isGrouped,
    title: householdsWords(households),
    detail: !isGrouped
      ? "No column says who belongs together, so each guest is on their own."
      : largest
        ? `The largest is ${largest.name}, ${peopleWords(largest.guests)}.`
        : undefined,
  };
}

function lookalikesLine(lookalikes: GuestImportCheck["lookalikes"]): LookLine | null {
  if (lookalikes.length === 0) return null;
  const isWithinFile = lookalikes.every(({ as }) => as.line !== null);
  const title = isWithinFile
    ? `${are(lookalikes.length, "row looks", "rows look")} like one before`
    : `${are(lookalikes.length, "looks", "look")} like people we have`;
  return { key: "lookalikes", isSettled: false, title, detail: "You’ll choose in the next step." };
}

/** What the file looks like with its columns as they are said to be. */
export function lookLines(
  { people }: Pick<GuestImportFile, "people">,
  check: GuestImportCheck,
  draft: ImportDraft,
): LookLine[] {
  const { problemCount, lookalikes, householdsNamedAlike } = check;
  const lines: (LookLine | null)[] = [
    namesLine(people, check),
    // With everybody held back there is nobody to count yet.
    check.guests === 0 ? null : householdsLine(check, draft),
    check.guests === 0 ? null : phonesLine(check),
    problemCount === 0
      ? null
      : {
          key: "problems",
          isSettled: false,
          title: `${are(problemCount, "cell doesn’t", "cells don’t")} read right`,
          detail: "You’ll put them right in the next step.",
        },
    lookalikesLine(lookalikes),
    householdsNamedAlike === 0
      ? null
      : {
          key: "alike",
          isSettled: false,
          title: `${are(householdsNamedAlike, "household has", "households have")} a name we have`,
          detail: "They come in as households of their own.",
        },
  ];
  return lines.filter((line) => line !== null);
}

interface NextWords {
  readonly title: string;
  readonly detail: string;
}

const ONCE_MORE = "You see everything once more before the last step.";

/** What the columns' step leads to: whoever may be here twice first, then what does not read. */
function afterMatching(check: GuestImportCheck | undefined): NextWords {
  if (!check) return { title: "Nobody is added yet", detail: ONCE_MORE };
  const { lookalikes, problemCount } = check;
  if (lookalikes.length > 0) {
    return {
      title: `${lookalikes.length} may be on the list already`,
      detail: "They’re left out unless you tick them in the next step.",
    };
  }
  if (problemCount > 0) {
    return {
      title: `${are(problemCount, "cell doesn’t", "cells don’t")} read right`,
      detail: "You put them right in the next step.",
    };
  }
  return { title: "It all reads right", detail: ONCE_MORE };
}

/**
 * What the card beside a step says of the next one.
 *
 * @example
 * nextCardWords("match", 163, check).title; // "4 may be on the list already"
 */
export function nextCardWords(
  step: ImportStep,
  people: number,
  check: GuestImportCheck | undefined,
): NextWords {
  if (step === "file") {
    return {
      title: `${peopleWords(people)} in this file`,
      detail: "Next, say what each column of it is.",
    };
  }
  if (step === "match") return afterMatching(check);
  if (step === "fix") return { title: "Nobody is added yet", detail: ONCE_MORE };
  return {
    title: "Nothing is sent to them",
    detail: "They go on the list. Each one can be changed later on their household’s page.",
  };
}

const SAME: Readonly<Record<GuestImportLookalike["by"], string>> = {
  phone: "Same mobile",
  email: "Same email",
  name: "Same name and household",
};

/** "Same mobile as Meera Rao, Rao household, on the list". */
export const lookalikeWords = ({ by, as }: GuestImportLookalike): string =>
  `${SAME[by]} as ${as.name}, ${as.household}, ${
    as.line === null ? "on the list already" : `on line ${as.line} of the file`
  }`;

export const addWords = (guests: number): string => `Add ${guestsWords(guests)}`;

export const addedTitle = ({ guests }: GuestImportResult): string =>
  guests === 1 ? "1 guest is on the list" : `${guests} guests are on the list`;

export const addedDetail = ({ households, leftOut }: GuestImportResult): string =>
  [
    `They are in ${householdsWords(households)}.`,
    leftOut === 0 ? null : `${are(leftOut, "person was", "people were")} left out.`,
    "Nothing has been sent to them.",
  ]
    .filter(Boolean)
    .join(" ");
