/** What a request is called on a list: a line, and not the whole of what they wrote. */
const TITLE_MAX = 90;

/** "Hi Ritu," or "Namaste!": a greeting, with the few words that may follow it, up to its comma or stop. */
const GREETING =
  /^(?:hi|hii+|hey|hello|dear|namaste|namaskar|good (?:morning|afternoon|evening))\b[^,.!?\n]{0,30}[,.!?\n]+\s*/iu;

/** Where a sentence ends: a stop with a space or the end after it ("2.5 lakh" goes on), or a new line. */
const SENTENCE_END = /[.!?।](?=\s|$)|\n/u;

function firstSentence(text: string): string {
  const end = SENTENCE_END.exec(text);
  if (!end) return text;
  const keepsMark = end[0] === "?" || end[0] === "!";
  return text.slice(0, end.index + (keepsMark ? 1 : 0)).trim();
}

/** Shortened at a word, and never through the middle of a character. */
function shortened(text: string): string {
  const characters = [...text];
  if (characters.length <= TITLE_MAX) return text;
  const cut = characters.slice(0, TITLE_MAX - 1).join("");
  const lastSpace = cut.lastIndexOf(" ");
  // Text with no spaces near the end is cut where it is.
  const atWord = lastSpace > TITLE_MAX / 2 ? cut.slice(0, lastSpace) : cut;
  return `${atWord.replace(/[\s,;:–-]+$/u, "")}…`;
}

/**
 * What a family's request is called, from their own words: its first sentence, past any greeting. They are
 * asked for one box and no title, and the team can rename it.
 *
 * @example
 * clientRequestTitle("Hi Ritu, can we have more flowers? Mum would love it."); // "Can we have more flowers?"
 */
export function clientRequestTitle(words: string): string {
  const text = words.trim();
  const past = text.replace(GREETING, "");
  const sentence = shortened(firstSentence(past === "" ? text : past) || text);
  const [first = "", ...rest] = sentence;
  return first.toLocaleUpperCase("en-IN") + rest.join("");
}
