import type { SceneName } from "@ampm/ui/styles";

import type { BandGround } from "@/components/site";

/*
 * The How it works page's words (PUB-02 + PUB-07, the boards Web-How and WebM-How), in one place until
 * the public site's i18n arrives. The plans match AMPM's decisions: hotel discovery is a one-month
 * subscription and renewal is a new purchase (A-3); its price is configuration, read from the public
 * plan catalogue when the page renders (plan-price.ts), never written here (AC-02.9 / AC-25.4); the
 * demo shows three locations with one real hotel each at indicative prices (decision log, 26 October
 * 2026).
 */

export interface StagePlan {
  readonly number: string;
  readonly title: string;
  /**
   * The plan whose catalogue price this stage shows. AMPM changes prices in settings (A-3), so the
   * page reads the price from the API instead of carrying it; the later stages have no list price.
   */
  readonly planType?: "hotel_discovery" | undefined;
  /** How the stage is paid for. */
  readonly terms: string;
  readonly youGet: readonly string[];
  readonly ampmDoes: readonly string[];
  /** Each stage keeps the colour and the drawing of its card on the home page. */
  readonly ground: BandGround;
  readonly scene: SceneName;
}

export const STAGE_PLANS: readonly StagePlan[] = [
  {
    number: "1",
    title: "Hotel discovery",
    planType: "hotel_discovery",
    terms: "One month from the day it activates. Renewal is a new purchase.",
    youGet: [
      "Search and filter hotels across India",
      "Venues, rooms, menus and photographs",
      "Indicative rates with the date they were checked",
      "Save, compare and enquire",
    ],
    ampmDoes: [
      "Refreshes seasonal rates through the year",
      "Checks availability with the property when you ask",
      "Marks any rate that has gone stale",
    ],
    ground: "peacock",
    scene: "lake",
  },
  {
    number: "2",
    title: "Hotel assistance",
    terms:
      "Availability checks are included. Negotiation, site visits, contract review and booking help are by agreement.",
    youGet: [
      "Availability for your dates, from the property",
      "Negotiated proposals",
      "Site visits arranged",
      "Booking milestones tracked",
    ],
    ampmDoes: [
      "Talks to the hotel for you",
      "Records every quote and proposal",
      "Brings each proposal to you to approve",
    ],
    ground: "card",
    scene: "haveli",
  },
  {
    number: "3",
    title: "Complete management",
    terms: "A management fee agreed with AMPM, separate from the subscription.",
    youGet: [
      "Functions, venues and the programme",
      "Vendor options to shortlist and select",
      "Designs, menus and invitations to approve",
      "Guest list, RSVP, rooms and transport",
    ],
    ampmDoes: [
      "Runs every vendor and the budget",
      "Keeps both family representatives in the loop",
      "Runs the day, then closes the accounts",
    ],
    ground: "wedding",
    scene: "wedding",
  },
];

/** The comparison's columns, one per stage, in the stages' order. */
export const COMPARISON_STAGES = ["Discovery", "Assistance", "Management"] as const;

export interface ComparisonRow {
  readonly label: string;
  /** Whether discovery, assistance and management include it, in the columns' order. */
  readonly included: readonly [boolean, boolean, boolean];
}

export const COMPARISON_ROWS: readonly ComparisonRow[] = [
  { label: "Search hotels with dated rates", included: [true, true, true] },
  { label: "Save, compare and enquire", included: [true, true, true] },
  { label: "Availability checks with the property", included: [true, true, true] },
  { label: "Negotiation and site visits", included: [false, true, true] },
  { label: "Proposals to approve", included: [false, true, true] },
  { label: "Functions, vendors and designs", included: [false, false, true] },
  { label: "Guests, RSVP, rooms and transport", included: [false, false, true] },
  { label: "A team on the wedding day", included: [false, false, true] },
];

/** The words behind the comparison's marks: the check says its own aloud, the other is printed. */
export const COMPARISON_MARK_LABELS = { included: "Included", excluded: "Not included" } as const;

/** The closing band's words: what is inside the demo, and that it opens by itself (D-442). */
export const DEMO_COPY = {
  title: "Try it before you buy",
  body: "The demo has three destinations with one real hotel in each, indicative prices, street view and a sample wedding. It opens as soon as you type the code we send you.",
} as const;

export interface FaqItem {
  readonly question: string;
  readonly answer: string;
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: "What happens when my month ends?",
    answer:
      "Your saved hotels and your enquiries stay readable. Nothing is deleted, and renewing brings everything back.",
  },
  {
    question: "Do I have to wait for the demo?",
    answer:
      "No. Leave your mobile number or your email, type the code we send you, and the demo opens there and then.",
  },
  {
    question: "Who creates my account?",
    answer:
      "AMPM does, after we’ve spoken. You’ll get an invitation, sign in with your mobile number or your email, add a few wedding details and pay by card or UPI.",
  },
  {
    question: "Are the prices final?",
    answer:
      "They’re indicative ranges, each with the date we last checked it. For your dates, ask for availability and the hotel team confirms with the property.",
  },
];
