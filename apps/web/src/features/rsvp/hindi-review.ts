import {
  guestHelpLine,
  guestMessageKey,
  GUEST_MESSAGE_TEMPLATES,
  renderTemplate,
  RSVP_NOTICES,
  type HouseholdLanguage,
  type InvitationType,
} from "@ampm/core";

import { RSVP_COPY } from "./rsvp-copy";

/*
 * Every line of the guest pages in English and under it in Hindi, as docs/guest-pages-hindi.md: somebody at AMPM who
 * reads Hindi goes over it before a guest does. Made by `rsvp-copy.test.ts`, which fails when the document is old.
 */

type Words = Readonly<Record<string, unknown>>;

/** What the words with a gap in them are filled with here, by their place in the catalogue. */
const SAMPLES: Readonly<Record<string, readonly (readonly unknown[])[]>> = {
  "steps.count": [[3, 6]],
  "steps.spoken": [[3, 6]],
  "welcome.invites": [
    [{ side: "bride", place: "Raj Niwas Palace, Udaipur", days: "12 to 14 February 2027" }],
    [{ side: null, place: "", days: "12 to 14 February 2027" }],
  ],
  "welcome.replyBy": [["24 January"]],
  "who.lead": [["groom"], [null]],
  "code.sent.whatsapp": [["+91 98765 00001"]],
  "code.sent.sms": [["+91 98765 00001"]],
  "household.invited": [[1], [4]],
  "coming.all": [[1], [2], [4], [7]],
  "coming.some": [[2, 4]],
  "bring.left": [[1], [3]],
  "bring.removeOf": [["Priya"]],
  "meals.eats": [["Priya"]],
  "meals.needsOf": [["Priya"]],
  "travel.line.arrival": [
    [{ mode: "flight", number: "6E 2131", day: "12 Feb", time: "13:05" }],
    [{ mode: "train", number: null, day: "12 Feb", time: null }],
    [{ mode: "road", number: null, day: "12 Feb", time: "16:00" }],
  ],
  "travel.line.departure": [
    [{ mode: "flight", number: null, day: "15 Feb", time: "09:10" }],
    [{ mode: "train", number: "12952", day: "15 Feb", time: null }],
    [{ mode: "road", number: null, day: "15 Feb", time: null }],
  ],
  "rooms.kept": [[1], [2], [7]],
  "identity.chosen": [["passport.jpg"]],
  "identity.consent": [["Priya"], [null]],
  "identity.got": [["Priya"]],
  "check.notTo": [["Mehendi"]],
  "check.allergies": [["Peanuts"]],
  "check.help": [["Wheelchair"]],
  "done.title": [["Udaipur"], [null]],
  "done.onTheList": [
    [1, 1],
    [1, 3],
    [4, 4],
    [2, 4],
  ],
  "errors.retryIn": [["0:42"]],
  time: [["11:00"], ["16:00"], ["19:30"]],
};

/** Not words to read: which language it is, and what the API says, which has a part of its own. */
const LEFT_OUT = new Set(["locale", "said"]);

type Pair = readonly [english: string, hindi: string];

function filled(path: string, words: unknown): readonly string[] {
  if (typeof words !== "function") return [String(words)];
  const samples = SAMPLES[path];
  if (samples === undefined) throw new Error(`Give ${path} an example in SAMPLES`);
  return samples.map((sample) => String(words(...sample)));
}

/** Each line of a catalogue beside the other's, in the order of the pages. */
function pairs(en: Words, hi: Words, under: readonly string[] = []): readonly Pair[] {
  return Object.keys(en).flatMap((key): readonly Pair[] => {
    if (LEFT_OUT.has(key)) return [];
    const [english, hindi, path] = [en[key], hi[key], [...under, key]];
    if (typeof english === "object" && english !== null)
      return pairs(english as Words, hindi as Words, path);
    const inHindi = filled(path.join("."), hindi);
    return filled(path.join("."), english).map((line, index) => [line, inHindi[index] ?? ""]);
  });
}

const lines = (all: readonly Pair[]): string =>
  all.map(([english, hindi]) => `- ${english}\n  - ${hindi}`).join("\n");

const noticePairs = (): readonly Pair[] =>
  RSVP_NOTICES.en.parts.flatMap(({ heading, paragraphs }, index): readonly Pair[] => {
    const inHindi = RSVP_NOTICES.hi.parts[index];
    return [
      [`**${heading}**`, `**${inHindi?.heading ?? ""}**`],
      ...paragraphs.map((words, at): Pair => [words, inHindi?.paragraphs[at] ?? ""]),
    ];
  });

/** What a guest's messages are filled with here; the words between are the family's, in the language they wrote. */
const messageValues = (language: HouseholdLanguage, words: string) => ({
  household: "Sharma",
  words,
  wedding: "Ananya & Kabir",
  link: "https://…",
  help: guestHelpLine(language, { phone: "+91 98200 11122", hours: "10:00–19:00" }),
});

/** An email to a guest, line for line: its subject, what stands around the family's words, and the button. */
function messageLines(type: InvitationType, language: HouseholdLanguage, words: string) {
  const template = GUEST_MESSAGE_TEMPLATES[guestMessageKey(type, language)] ?? {};
  const { content } = renderTemplate(template, "email", messageValues(language, words));
  if (content?.kind !== "email") throw new Error(`No email for ${type} in ${language}`);
  const button = /<a [^>]*>(.*?)<\/a>/.exec(content.html)?.[1];
  const said = content.text.split("\n").filter(Boolean);
  return [content.subject, ...said, ...(button ? [button] : [])];
}

/** Every message to a guest, each line once: most stand in all four. */
function messagePairs(): readonly Pair[] {
  const types = ["save_the_date", "invitation", "reminder", "update"] as const;
  const all = types.flatMap((type): readonly Pair[] => {
    const inHindi = messageLines(type, "hi", "(परिवार के शब्द)");
    return messageLines(type, "en", "(the family’s words)").map((line, at) => [
      line,
      inHindi[at] ?? "",
    ]);
  });
  return [...new Map(all.map((pair) => [pair.join("\n"), pair])).values()];
}

const TITLES: Readonly<Record<string, string>> = {
  steps: "On every page",
  welcome: "The invitation",
  help: "The RSVP team’s number",
  who: "Who are you",
  code: "The code",
  household: "Is this you",
  held: "Not found",
  coming: "Who comes to what",
  bring: "Bringing somebody",
  meals: "What everybody eats",
  travel: "How they travel",
  rooms: "The room",
  identity: "An ID for the hotel",
  check: "Before sending",
  done: "The thank you",
  ask: "A message to the team",
  gone: "A link that has stopped",
  noLink: "No link",
  unreachable: "The invitation cannot be opened",
  broken: "A page that failed",
  notFound: "A page that is not there",
  errors: "When something goes wrong",
  botCheck: "The check that a person is there",
};

/** The whole document, as Prettier leaves it. */
export function reviewSheet(): string {
  const { en, hi } = RSVP_COPY;
  const isPart = (key: string) => typeof en[key as keyof typeof en] === "object";
  const loose = Object.fromEntries(Object.entries(en).filter(([key]) => !isPart(key)));
  const parts = Object.keys(en).filter(isPart);
  const sections = parts.map((key) => {
    const part = { [key]: en[key as keyof typeof en] };
    return `## ${TITLES[key] ?? key}\n\n${lines(pairs(part, hi as unknown as Words))}`;
  });
  return [
    "# The guest pages in Hindi",
    "Somebody at AMPM who reads Hindi goes over every line here before a guest does. Each English line has the Hindi under it; names, days and places are examples. This file is made from the code, so write what to change beside it and not in it.",
    `## Single words\n\n${lines(pairs(loose, hi as unknown as Words))}`,
    ...sections,
    `## Messages to guests\n\nThe emails around the family’s own words, and what the team sends by hand on WhatsApp.\n\n${lines(messagePairs())}`,
    `## The privacy notice\n\nBoth are a draft until AMPM’s counsel has read them.\n\n${lines(noticePairs())}`,
  ]
    .join("\n\n")
    .concat("\n");
}
