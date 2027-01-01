import Link from "next/link";

import { cn, textStyles } from "@ampm/ui/styles";

import {
  ClosingBand,
  PhotoOpening,
  SectionHeading,
  SplitBand,
  capsLinkStyles,
} from "@/components/site";

import { ArticleRow, ArticleTile } from "./article-tiles";
import { ArticlesBrowser } from "./articles-browser";
import { TOPICS, type Article } from "./articles";
import { INSIGHTS_COPY as COPY, articleHref } from "./insights-content";

const HEADING_ID = "insights-page-heading";
const NEWEST_ID = "newest-article";

/** The newest article: half the page for its photograph, and its first lines on ivory. */
function Newest({ article }: { readonly article: Article }) {
  return (
    <SplitBand photo={article.photo} ground="ivory" labelledBy={NEWEST_ID} className="gap-4.5">
      <p className={textStyles({ variant: "caption", tone: "accent", weight: "bold" })}>
        {article.topic}
      </p>
      <SectionHeading id={NEWEST_ID}>{article.title}</SectionHeading>
      <p className={textStyles({ tone: "body" })}>{article.summary}</p>
      <Link href={articleHref(article.slug)} className={capsLinkStyles}>
        {COPY.read}
      </Link>
    </SplitBand>
  );
}

/** What AMPM's people have written (AsInsights): the newest first, then the rest by topic. */
export function InsightsPage({ articles }: { readonly articles: readonly Article[] }) {
  const [newest, ...others] = articles;
  return (
    <>
      <PhotoOpening
        photo="tree2"
        frame={{ left: 60, top: 50 }}
        headingId={HEADING_ID}
        heading={
          <SectionHeading as="h1" id={HEADING_ID} className="max-w-4xl">
            {COPY.title}
          </SectionHeading>
        }
      >
        <p className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>{COPY.lead}</p>
      </PhotoOpening>
      {newest ? <Newest article={newest} /> : null}
      {others.length > 0 ? (
        <ArticlesBrowser
          topics={TOPICS.filter((topic) => others.some((article) => article.topic === topic))}
          items={others.map((article) => ({
            key: article.slug,
            topic: article.topic,
            tile: <ArticleTile {...article} />,
            row: <ArticleRow {...article} />,
          }))}
        />
      ) : null}
      <ClosingBand headingId="insights-closing" second={null} />
    </>
  );
}
