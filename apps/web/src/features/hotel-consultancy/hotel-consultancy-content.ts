import type { PlanRoom } from "@/components/site";

/*
 * The hotel consultancy's words (the board AsHotelConsultancy). Its plan and its shortlist are examples, and say so: no
 * hotel is named and no rate is given.
 */
export const HOTEL_CONSULTANCY_COPY = {
  title: "The right property for the right celebration.",
  lead: "Hotel Consultancy & Selection is a service of its own. Take it even if you plan the rest of the wedding yourself.",
  action: "Request a property review",
  questionsTitle: "Five questions, answered before you commit.",
  questionsText:
    "A strategic, data-driven approach to the hotel and venue, with complete analysis, feasibility and commercial guidance.",
  planTitle: "Every function, in the venue that fits it.",
  planText:
    "We set each function in its venue, with the guests you expect against what the venue holds. A tight fit, like the haldi in this example, shows up now and not on the day.",
  planNote: "An example, not a real hotel",
  planLabel:
    "An example plan of a lakeside hotel: mehendi in the court, 168 of 180 guests. Haldi on the terrace, 112 of 120. Sangeet on the lawn, 236 of 350. Wedding in the hall, 251 of 420.",
  shortlistTitle: "What you receive: a straight answer.",
  shortlistCaption: "Sample shortlist, 300 guests",
  stepsTitle: "From brief to signed hotel.",
  closingTitle: "Tell us the dates and the guest count.",
  closingText: "We’ll start with the property.",
} as const;

export const PLAN_ROOMS: Readonly<Record<"court" | "terrace" | "hall" | "lawn", PlanRoom>> = {
  court: { name: "Mehendi", line: "168 of 180" },
  terrace: { name: "Haldi", line: "112 of 120" },
  hall: { name: "Wedding", line: "251 of 420" },
  lawn: { name: "Sangeet", line: "236 of 350" },
};

export interface PropertyQuestion {
  readonly question: string;
  readonly service: string;
  readonly text: string;
}

export const PROPERTY_QUESTIONS: readonly PropertyQuestion[] = [
  {
    question: "Can everyone stay together?",
    service: "Accommodation & Room Inventory",
    text: "Room categories, how many can be held, and for which nights.",
  },
  {
    question: "Will every function fit?",
    service: "Venue Capacity & Event Suitability",
    text: "Which lawn, court or ballroom suits each event at your guest count.",
  },
  {
    question: "What will it really cost?",
    service: "Commercials & Buyout Analysis",
    text: "Rates, minimums, taxes, and what a full buyout would include.",
  },
  {
    question: "How easily can guests reach it?",
    service: "Location, Access & Logistics",
    text: "Airport distance, coach access, load-in and transfers.",
  },
  {
    question: "Should you go ahead?",
    service: "Property Feasibility & Recommendation",
    text: "A clear recommendation, with the reasons and the risks.",
  },
];

/** One hotel of the sample. */
export interface SampleHotel {
  readonly name: string;
  readonly rooms: number;
  /** The guests its largest venue holds. */
  readonly largest: number;
  readonly venues: number;
  readonly rates: string;
  readonly checked: string;
  /** What AMPM makes of it, and why. */
  readonly verdict: string;
  readonly why: string;
}

export const SAMPLE_HOTELS: readonly SampleHotel[] = [
  {
    name: "A palace on the lake",
    rooms: 80,
    largest: 420,
    venues: 4,
    rates: "Within budget",
    checked: "2 December",
    verdict: "Recommended",
    why: "Holds all four functions under one roof.",
  },
  {
    name: "A haveli by the water",
    rooms: 64,
    largest: 350,
    venues: 3,
    rates: "Within budget",
    checked: "28 November",
    verdict: "Close second",
    why: "Quieter and cheaper, but one venue short.",
  },
  {
    name: "A resort in the hills",
    rooms: 120,
    largest: 600,
    venues: 3,
    rates: "Below budget",
    checked: "14 June",
    verdict: "Recheck rates",
    why: "The most rooms. Rates are six months old.",
  },
];

/** The sample's lines from a tablet, where it is a table. */
export const SHORTLIST_ROWS: readonly {
  readonly label: string;
  readonly of: (hotel: SampleHotel) => string | number;
}[] = [
  { label: "Rooms", of: (hotel) => hotel.rooms },
  { label: "Largest venue, guests", of: (hotel) => hotel.largest },
  { label: "Venues", of: (hotel) => hotel.venues },
  { label: "Room rates", of: (hotel) => hotel.rates },
  { label: "Rate last checked", of: (hotel) => hotel.checked },
];

export const VIEW_LABEL = "Our view";

export const STEPS = [
  { title: "Brief", text: "Dates, guests, functions, budget" },
  { title: "Longlist", text: "Every property that could work" },
  { title: "Analysis", text: "The five questions, answered" },
  { title: "Site visit", text: "You see the best two or three" },
  { title: "Recommendation", text: "One hotel, with the terms agreed" },
] as const;
