import {
  CHILD_AGE_MAX,
  GUEST_EMAIL_REFUSAL,
  GUEST_PHONE_REFUSAL,
  guestCreateRequest,
  type DietaryPreference,
  type GuestAgeBand,
  type GuestSide,
} from "@ampm/core";

/*
 * What a cell of a family's list says (TW-58), as families write it: "NV", "Boy side", "8 yrs", two numbers with a
 * slash between them. A blank cell never comes here. What does not read is a problem the team is shown, and nothing
 * is guessed.
 */

/** What a cell reads as. With a `problem` beside a value, the value is taken and the team is told. */
export type CellRead<T> =
  { readonly value: T; readonly problem?: string } | { readonly problem: string };

/** A cell in its bare letters and digits: "N.V." is `nv`, "Boy's side" is `boysside`. */
const bare = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");

type Words<T> = ReadonlyMap<string, T>;

const wordsOf = <T extends string>(words: Readonly<Record<T, readonly string[]>>): Words<T> =>
  new Map(
    (Object.entries(words) as [T, readonly string[]][]).flatMap(([value, list]) =>
      list.map((word) => [word, value] as const),
    ),
  );

const FOOD = wordsOf<DietaryPreference>({
  veg: ["veg", "v", "vegetarian", "pureveg", "shakahari", "शाकाहारी"],
  non_veg: ["nonveg", "nv", "nonvegetarian", "nveg", "mansahari", "मांसाहारी"],
  jain: ["jain", "j", "jainfood", "jainveg", "जैन"],
  vegan: ["vegan"],
  eggetarian: ["eggetarian", "egg", "vegegg", "eggveg"],
  other: ["other"],
});

const SIDE = wordsOf<GuestSide>({
  bride: [
    "bride",
    "brides",
    "brideside",
    "bridesside",
    "girl",
    "girlside",
    "girlsside",
    "ladki",
    "ladkiwale",
    "b",
  ],
  groom: [
    "groom",
    "grooms",
    "groomside",
    "groomsside",
    "boy",
    "boyside",
    "boysside",
    "ladka",
    "ladkewale",
    "g",
  ],
  both: ["both", "bothsides", "common", "mutual"],
  other: ["other"],
});

const YES = new Set([
  "yes",
  "y",
  "x",
  "true",
  "invited",
  "coming",
  "haan",
  "ha",
  "ok",
  "हाँ",
  "हां",
]);
const NO = new Set(["no", "n", "false", "notinvited", "na", "nil", "नहीं"]);
const TICK = /^[✓✔☑]/;

function wordOf<T>(words: Words<T>, text: string, problem: string): CellRead<T> {
  const value = words.get(bare(text));
  return value === undefined ? { problem } : { value };
}

export const foodOf = (text: string): CellRead<DietaryPreference> =>
  wordOf(FOOD, text, "Write veg, non-veg, Jain, vegan or eggetarian.");

export const sideOf = (text: string): CellRead<GuestSide> =>
  wordOf(SIDE, text, "Write bride, groom or both.");

/** Whether somebody comes to a function: a yes, a tick, or how many of them do. */
export function yesOf(text: string): CellRead<boolean> {
  const word = bare(text);
  if (TICK.test(text.trim()) || YES.has(word)) return { value: true };
  if (word === "" || NO.has(word)) return { value: false };
  if (/^\d{1,3}$/.test(word)) return { value: Number(word) > 0 };
  return { problem: "Write yes or no." };
}

/** Words of up to this many letters; longer ones are left for the team to shorten. */
export function wordsUpTo(max: number, text: string): CellRead<string> {
  const said = text.replace(/\s+/g, " ").trim();
  if (said.length <= max) return { value: said };
  return { problem: `Longer than ${max.toLocaleString("en-IN")} letters. Write it shorter.` };
}

/** A longer text, with its lines as they were written. */
export function textUpTo(max: number, text: string): CellRead<string> {
  if (text.length <= max) return { value: text };
  return { problem: `Longer than ${max.toLocaleString("en-IN")} letters. Write it shorter.` };
}

const { phone, email } = guestCreateRequest.shape;
const BETWEEN_NUMBERS = /[/,;|\n&]|\bor\b/i;

const numberIn = (text: string): string | null => phone.safeParse(text.trim()).data ?? null;

export function phoneOf(text: string): CellRead<string> {
  const value = numberIn(text);
  if (value) return { value };
  const [first, ...more] = text.split(BETWEEN_NUMBERS).map(numberIn);
  if (first && more.length > 0)
    return { value: first, problem: "More than one number. The first is taken." };
  return { problem: GUEST_PHONE_REFUSAL };
}

export function emailOf(text: string): CellRead<string> {
  const value = email.safeParse(text).data;
  return value ? { value } : { problem: GUEST_EMAIL_REFUSAL };
}

export interface AgeRead {
  readonly ageBand: GuestAgeBand;
  readonly age: number | null;
}

const AGE_WORDS: Words<GuestAgeBand> = wordsOf<GuestAgeBand>({
  adult: ["adult", "a", "adults", "senior", "elder"],
  child: ["child", "c", "kid", "kids", "children", "boy", "girl"],
  infant: ["infant", "i", "baby", "toddler"],
});

/** "8", "8 yrs" and "Child"; under a year is an infant. */
export function ageOf(text: string): CellRead<AgeRead> {
  const band = AGE_WORDS.get(bare(text));
  if (band) return { value: { ageBand: band, age: null } };
  const [, digits] = /^(\d{1,3})(?:yrs?|years?|yo|yearsold)?$/.exec(bare(text)) ?? [];
  if (digits === undefined || Number(digits) > 120) {
    return { problem: "Write an age in years, or adult, child or infant." };
  }
  const age = Number(digits);
  if (age > CHILD_AGE_MAX) return { value: { ageBand: "adult", age: null } };
  return { value: age === 0 ? { ageBand: "infant", age: null } : { ageBand: "child", age } };
}

/** How many a household is in all: "5", "5 pax", "2+3". */
export function peopleOf(text: string): CellRead<number> {
  const said = text.toLowerCase().replace(/\b(?:pax|persons?|people|members|nos?)\b|\s/g, "");
  if (!/^\d{1,3}(?:\+\d{1,3})*$/.test(said))
    return { problem: "Write how many they are, such as 4." };
  return { value: said.split("+").reduce((sum, part) => sum + Number(part), 0) };
}

const TITLES =
  /^((?:mr|mrs|ms|miss|dr|shri|smt|prof|col|capt|master)\.?)\s+(?!(?:&|and|\+)\s?)(.+)$/i;

export interface NameRead {
  readonly salutation: string | null;
  readonly firstName: string;
  readonly lastName: string | null;
}

/** A name written in one cell: a title before it, and the last word as the last name. "Mr & Mrs Shah" stays whole. */
export function nameOf(text: string): CellRead<NameRead> {
  const said = text.replace(/\s+/g, " ").trim();
  const [, title, rest] = TITLES.exec(said) ?? [];
  const name = rest ?? said;
  const isSeveral = /&|\+|\band\b/i.test(name);
  const at = isSeveral ? -1 : name.lastIndexOf(" ");
  const firstName = at < 0 ? name : name.slice(0, at);
  const lastName = at < 0 ? null : name.slice(at + 1);
  if (firstName.length > 100 || (lastName?.length ?? 0) > 100) {
    return { problem: "Longer than a name can be. Write it shorter." };
  }
  return { value: { salutation: title ?? null, firstName, lastName } };
}
