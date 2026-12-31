import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ArticlePage } from "@/features/insights/article-page";
import { ARTICLES, areInsightsReady } from "@/features/insights/articles";

interface PageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

/** How many articles stand under the one being read. */
const NEXT = 3;

async function articleOf({ params }: PageProps) {
  const { slug } = await params;
  return areInsightsReady ? ARTICLES.find((article) => article.slug === slug) : undefined;
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const article = await articleOf(props);
  return article ? { title: `${article.title} · AMPM`, description: article.summary } : {};
}

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** One article (AsArticle); any other address is the site's not-found page. */
export default async function Page(props: PageProps) {
  const article = await articleOf(props);
  if (!article) notFound();
  return (
    <ArticlePage
      article={article}
      next={ARTICLES.filter((other) => other !== article).slice(0, NEXT)}
    />
  );
}
