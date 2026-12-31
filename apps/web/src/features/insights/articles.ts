import type { PhotoName } from "@ampm/ui/styles";

/** What an article is about: the pills over the list (AsInsights). */
export const TOPICS = ["Hotels", "Planning", "Budgets", "Hospitality", "Production"] as const;
export type Topic = (typeof TOPICS)[number];

export interface ArticlePart {
  readonly title: string;
  readonly paragraphs: readonly string[];
}

/** One article by somebody at AMPM (AsInsights, AsArticle). */
export interface Article {
  /** The page's address: `/insights/[slug]`. */
  readonly slug: string;
  readonly topic: Topic;
  readonly title: string;
  /** What it says in two lines, for the list and for search engines. */
  readonly summary: string;
  readonly minutes: number;
  readonly photo: PhotoName;
  readonly opening: string;
  readonly parts: readonly ArticlePart[];
  /** "Written by Meera Joshi, who books hotels for AMPM." */
  readonly author: string;
}

/**
 * The articles on /insights, newest first. The boards' articles are samples nobody at AMPM wrote, so there is none until
 * AMPM supplies three with their authors (OPEN-QUESTIONS.md).
 */
export const ARTICLES: readonly Article[] = [];

/** How many articles Insights opens with. */
const ENOUGH_ARTICLES = 3;

/** Whether Insights is shown anywhere: a list of one would look forgotten. */
export const areInsightsReady = ARTICLES.length >= ENOUGH_ARTICLES;
