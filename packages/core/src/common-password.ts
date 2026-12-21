/*
 * Passwords long enough for AMPM's rule yet among the first anyone tries: "password12345",
 * "Welcome@2026", "qwertyuiop12" (D-277). The words are the ones that lead every published list of leaked
 * passwords, and AMPM's own. A word is refused only when next to nothing else is with it, so a phrase
 * that happens to hold one ("my password is a mango") is fine.
 */

/** Longest first where one begins another, so the whole word is taken. */
const COMMON_WORDS = [
  "administrator",
  "superadmin",
  "admin",
  "ampmverse",
  "ampm",
  "password",
  "passwort",
  "passw",
  "pass",
  "welcome",
  "letmein",
  "iloveyou",
  "changeme",
  "default",
  "secret",
  "login",
  "guest",
  "test",
  "user",
  "monkey",
  "dragon",
  "football",
  "cricket",
  "princess",
  "sunshine",
  "superman",
  "master",
  "india",
  "bharat",
  "krishna",
  "ganesh",
  "wedding",
  "hotel",
] as const;

/** Rows of keys and runs of characters that fingers follow; read backwards too. */
const RUNS = [
  "01234567890123456789",
  "abcdefghijklmnopqrstuvwxyz",
  "qwertyuiopasdfghjklzxcvbnm",
  "1qaz2wsx3edc4rfv5tgb6yhn7ujm",
].flatMap((run) => [run, [...run].reverse().join("")]);

/** How many characters outside the words and runs make a password worth having. */
const ENOUGH_OF_ITS_OWN = 5;

const LOOKALIKES: Readonly<Record<string, string>> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
};

/** "p@ssw0rd" as the word it stands for; one character for one, so positions still match. */
function asWords(text: string): string {
  return [...text].map((character) => LOOKALIKES[character] ?? character).join("");
}

/** How far a run of keys, a repeated character or a year goes from here; 0 when there is none. */
function patternLength(text: string, from: number): number {
  const rest = text.slice(from);
  const year = /^(19|20)\d\d/.exec(rest)?.[0].length ?? 0;
  const repeated = /^(.)\1{2,}/.exec(rest)?.[0].length ?? 0;
  let run = 0;
  for (let length = 3; length <= rest.length; length += 1) {
    if (!RUNS.some((candidate) => candidate.includes(rest.slice(0, length)))) break;
    run = length;
  }
  return Math.max(year, repeated, run);
}

/**
 * Whether a password is one of the first to be guessed: a well-known word, a run of keys, a year or one
 * character over and over, with fewer than five characters of its own beside them.
 *
 * @example
 * isCommonPassword("password12345"); // true
 * isCommonPassword("Welcome@2026"); // true
 * isCommonPassword("lantern river mango"); // false
 */
export function isCommonPassword(password: string): boolean {
  const text = password.toLowerCase();
  const words = asWords(text);
  if (new Set(text).size < ENOUGH_OF_ITS_OWN) return true;
  let own = 0;
  for (let at = 0; at < text.length;) {
    const word = COMMON_WORDS.find((candidate) => words.startsWith(candidate, at))?.length ?? 0;
    const known = Math.max(word, patternLength(text, at));
    if (known === 0) own += 1;
    at += Math.max(known, 1);
  }
  return own < ENOUGH_OF_ITS_OWN;
}
