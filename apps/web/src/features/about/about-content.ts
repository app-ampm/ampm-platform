import type { RuledColumn, RuledRow } from "@/components/site";

/*
 * The about page's words (PUB-05, the board AsAbout). The board also draws four portraits with a name under each: they are
 * left out until AMPM gives its people's names and photographs (OPEN-QUESTIONS.md).
 */
export const ABOUT_COPY = {
  title: "Structure behind the celebration.",
  lead: "AMPM is a wedding architecture, hotel consultancy and destination management company.",
  beliefTitle: "We treat a wedding the way an architect treats a building.",
  belief: [
    "The property is the site. The functions are the rooms. Every vendor works from one plan, and nothing is built until that plan holds.",
    "It is why we begin with the hotel, and why our clients can see every option, price and decision in one place.",
  ],
  disciplinesTitle: "Four disciplines, in this order.",
  promisesTitle: "What you can hold us to.",
} as const;

export const DISCIPLINES: readonly RuledRow[] = [
  {
    title: "Strategy",
    children:
      "What the celebration is for, who is coming, and what it may cost. Agreed before anything is booked.",
  },
  {
    title: "Property intelligence",
    children:
      "Rooms, venues, access and commercials, studied until one hotel clearly fits the plan.",
  },
  {
    title: "Hospitality",
    children:
      "Rooms, transfers, meals and the guest list, planned with the same care as the functions.",
  },
  {
    title: "Execution",
    children: "One team runs every vendor, cue and checklist, through to the last departure.",
  },
];

/** What the product itself keeps to: a date on every rate, a version for every yes, a checklist before every function. */
export const PROMISES: readonly RuledColumn[] = [
  {
    title: "Rates carry a date",
    children: "Every hotel rate shows when AMPM last checked it.",
  },
  {
    title: "Nothing without your yes",
    children: "Designs, menus and proposals come as versions. You approve the exact one.",
  },
  {
    title: "Ready before it’s live",
    children: "No function begins until its checklist is complete.",
  },
];
