/*
 * The words of the platform's page (the board AsVerse). They say what AMPMverse does today: the functions are a list and
 * not a drawing of the venue, and nothing is said of how many yeses a family needs (each family sets that).
 */
export const VERSE_COPY = {
  lead: "Our private wedding intelligence platform. Evaluate hotels, plan events, manage hospitality, track budgets and work with the AMPM team in real time.",
  clientLogin: "Client login",
  invitation: "Request an invitation",
  budgetTitle: "See where every rupee goes.",
  budgetText:
    "Your budget is drawn as a plan. Each room is a category, a bigger room is more money, and it fills as you approve.",
  invitedTitle: "By invitation only.",
  closingTitle: "Already invited?",
  closingText: "Your wedding is waiting inside.",
} as const;

export interface VersePart {
  readonly title: string;
  readonly claim: string;
  readonly text: string;
}

/** What a family does in it, in the order of a wedding. */
export const VERSE_PARTS = {
  plan: {
    title: "Plan",
    claim: "The whole weekend in one place.",
    text: "Every function has its venue, its time, its guest count and its checklist.",
  },
  compare: {
    title: "Compare",
    claim: "Hotels side by side, on the facts.",
    text: "A tick marks the best on each line. Every rate shows the date AMPM last checked it.",
  },
  collaborate: {
    title: "Collaborate",
    claim: "Approve the exact version.",
    text: "Comment on a design, see what changed, then decide. Guests reply on a page of their own, one answer for the household.",
  },
  execute: {
    title: "Execute",
    claim: "The day runs to the minute.",
    text: "The AMPM team works from the same plan on site, even without a signal.",
  },
} as const satisfies Readonly<Record<string, VersePart>>;

export const INVITATION_STEPS = [
  { title: "We talk", text: "A consultant learns about the wedding." },
  { title: "We invite you", text: "Your invitation comes by email." },
  { title: "You sign in", text: "Enter a one-time code, and your wedding opens." },
] as const;
