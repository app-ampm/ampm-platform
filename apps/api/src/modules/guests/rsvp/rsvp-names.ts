/*
 * Whether the name somebody typed is a name on the list (AC-10.11). It is the same name or it is not: a near one is
 * for the RSVP team to look at, never for a page that anybody with the link can try.
 */

/** The accents of Latin letters alone: a Hindi vowel is a mark too, and carries the word. */
const ACCENTS = /[̀-ͯ]/g;
/** Whatever is no letter, mark or digit of any script. */
const BETWEEN = /[^\p{L}\p{M}\p{N}]+/gu;

/**
 * A name as people compare them: no capitals, accents or punctuation, and one space between words.
 *
 * @example
 * comparable("  D'Souza,  ANDRÉ "); // "d souza andre"
 */
export const comparable = (name: string): string =>
  name
    .normalize("NFKD")
    .replace(ACCENTS, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(BETWEEN, " ")
    .trim();

export interface NamedPerson {
  readonly salutation: string | null;
  readonly firstName: string;
  readonly lastName: string | null;
}

/** A household as it can be asked for: by its own name, or by the full name of anybody in it. */
export interface NamedHousehold {
  readonly name: string;
  readonly guests: readonly NamedPerson[];
}

const words = (...parts: readonly (string | null)[]): string =>
  comparable(parts.filter((part) => part !== null).join(" "));

/**
 * Whether somebody's name is this household's.
 *
 * @example
 * isNamed({ name: "Sen family", guests: [{ salutation: "Mrs", firstName: "Asha", lastName: "Sen" }] }, "asha sen"); // true
 */
export function isNamed({ name, guests }: NamedHousehold, typed: string): boolean {
  const wanted = comparable(typed);
  if (wanted === "") return false;
  if (comparable(name) === wanted) return true;
  return guests.some(
    ({ salutation, firstName, lastName }) =>
      words(firstName, lastName) === wanted || words(salutation, firstName, lastName) === wanted,
  );
}
