import type { PhotoFrame, PhotoName } from "@ampm/ui/styles";

/*
 * The How it works page's words (PUB-02, the board AsHow). Hotel discovery's price is configuration, read from the public
 * plan catalogue when the page renders (plan-price.ts) and never written here (AC-02.9 / AC-25.4); the later stages have
 * no list price.
 */
export const HOW_COPY = {
  title: "Three stages. Stop at any of them.",
  lead: "Some families only need a hotel. Others hand us the whole wedding. Each stage stands on its own.",
  costs: "Costs",
  ampm: "AMPM",
  /** What the first stage costs while the catalogue cannot say. */
  noPrice: "One payment for one month",
  access: "Ways to get access",
  closingTitle: "Not sure where to start?",
  closingText: "Tell us what you’ve decided so far, and we’ll say which stage fits.",
  ask: "Ask us",
} as const;

export interface Stage {
  readonly title: string;
  readonly text: string;
  /** What it costs in words; the first stage shows the catalogue's price instead. */
  readonly costs: string | null;
  readonly ampm: string;
  readonly photo: PhotoName;
  readonly frame: PhotoFrame;
}

export const STAGES: readonly Stage[] = [
  {
    title: "1. Find the hotel",
    text: "You search the hotels we’ve checked, compare them and ask about your dates.",
    costs: null,
    ampm: "Checks every rate, and speaks to the hotels",
    photo: "lake",
    frame: { left: 60, top: 50 },
  },
  {
    title: "2. Get it booked",
    text: "We negotiate, visit, read the contract and book it with you.",
    costs: "A fee, agreed first",
    ampm: "Negotiates, visits, reads the contract",
    photo: "book",
    frame: { left: 50, top: 50 },
  },
  {
    title: "3. Let us build the wedding",
    text: "Design, vendors, guests, budget and the days themselves.",
    costs: "A fee, agreed first",
    ampm: "Plans and runs the whole wedding",
    photo: "mandap",
    frame: { left: 40, top: 50 },
  },
];
