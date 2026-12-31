import type { RuledRow } from "@/components/site";

/*
 * The words of the ways to get access (PUB-07, the board AsAccess). The plan's price and length come from the public
 * catalogue (plan-price.ts). The board leaves room for a line on taxes and says the demo never ends: neither is a fact
 * AMPM has settled, so neither is said.
 */
export const ACCESS_COPY = {
  title: "See the hotels, with their rates.",
  lead: "Look around for free, or open every hotel for a month.",
  plansLabel: "Ways to get access",
  requestAccess: "Request access",
  /** In the price's place while no plan is on sale, or the catalogue cannot say. */
  onRequest: "On request",
  onRequestText: "Tell us about the wedding, and we’ll send you the price.",
  discovery: "Hotel discovery",
  demo: "A look around first",
  free: "Free",
  demoText: "Nothing to pay, and no account to open.",
  openDemo: "Open the demo",
  stepsTitle: "How you get in",
  questionsTitle: "Good questions",
  terms: (version: string | null) => (version ? `Terms, version ${version}` : "Terms"),
  refunds: "Refunds",
  closingText: "Tell us what you know today, and we’ll open the right door.",
} as const;

/** What a hotel discovery plan opens. */
export const DISCOVERY_INCLUDES = [
  "Every hotel, with its rates and the day we checked them",
  "Compare up to four side by side",
  "Ask about your dates",
  "A person to answer you",
] as const;

export const DEMO_INCLUDES = [
  "Three places, one real hotel in each",
  "Guide prices, so you know what to expect",
  "A sample wedding to walk through",
] as const;

export const ACCESS_STEPS: readonly RuledRow[] = [
  { title: "You ask", children: "Leave your name, email and rough dates." },
  { title: "We call", children: "About ten minutes, to understand the wedding." },
  {
    title: "We open your account",
    children: "You get an email with a link, and pay inside.",
  },
];

export const ACCESS_QUESTIONS: readonly RuledRow[] = [
  {
    title: "Why do I have to ask first?",
    children:
      "We open each account ourselves, after a short call. It keeps hotel rates with families who are planning a wedding.",
  },
  {
    title: "Does it renew by itself?",
    children:
      "No. It ends when its time is up. You can still read the names you saved and what you asked, and renewing opens the rest again.",
  },
  {
    title: "Can I get my money back?",
    children: "No. It’s one payment, and we don’t refund it.",
  },
  {
    title: "Is planning included?",
    children: "No. Planning and booking help have their own fee, agreed before we start.",
  },
  {
    title: "Do I have to wait for the demo?",
    children: "No. Leave your email, type the code we send you, and the demo opens there and then.",
  },
];
