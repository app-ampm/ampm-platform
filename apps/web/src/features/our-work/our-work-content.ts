import { OUR_WORK_HREF } from "@/components/site/site-links";

/** A wedding's page. */
export function caseStudyHref(slug: string): string {
  return `${OUR_WORK_HREF}/${slug}`;
}

/** The words of /our-work and of a wedding's page (AsWork, AsCase); the weddings themselves are in `case-studies.ts`. */
export const OUR_WORK_COPY = {
  metaTitle: "Our Work · AMPM",
  title: "Real celebrations. Structured excellence.",
  lead: "Each case study sets out the challenge, the strategy, the execution and the results.",
  destination: "Destination",
  guests: "Guests",
  functions: "Functions",
  length: "Length",
  challenge: "Challenge",
  strategy: "Strategy",
  execution: "Execution",
  results: "Results",
  readMore: "Read the case study",
  moreTitle: "More celebrations.",
  guestsShort: (count: number) => `${count} guests`,
  askedTitle: "What they asked for",
  builtTitle: "How we built it",
  back: "Our Work",
} as const;
