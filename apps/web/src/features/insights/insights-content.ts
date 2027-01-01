import { INSIGHTS_HREF } from "@/components/site/site-links";

/** An article's page. */
export function articleHref(slug: string): string {
  return `${INSIGHTS_HREF}/${slug}`;
}

/** The words of /insights and of an article's page (AsInsights, AsArticle). */
export const INSIGHTS_COPY = {
  title: "Knowledge worth planning with.",
  lead: "Perspectives from the AMPM team on hotels, budgets, hospitality and production.",
  metaTitle: "Insights · AMPM",
  read: "Read the article",
  latest: "Latest",
  topics: "Topic",
  all: "All",
  /** Read out when a topic is chosen. */
  shown: (count: number, topic: string) =>
    `${count} ${count === 1 ? "article" : "articles"}${topic === "all" ? "" : ` about ${topic.toLowerCase()}`}`,
  back: "Insights",
  minutes: (count: number) => (count === 1 ? "One minute to read." : `${count} minutes to read.`),
  next: "Read next",
} as const;
