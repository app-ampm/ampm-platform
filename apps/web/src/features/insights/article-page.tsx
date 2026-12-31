import Link from "next/link";

import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { Band, ClosingBand, INSIGHTS_HREF, Photo, SectionHeading } from "@/components/site";

import { ArticleTile } from "./article-tiles";
import type { Article } from "./articles";
import { INSIGHTS_COPY as COPY } from "./insights-content";

const HEADING_ID = "article-heading";
const WORDS = cn(textStyles(), "text-lg lg:text-lg");

function ArticleHead({ article }: { readonly article: Article }) {
  return (
    <Band className="gap-4 pt-8 md:pb-14 md:pt-14 xl:pb-14 xl:pt-18">
      <Link
        href={INSIGHTS_HREF}
        className={cn(
          textStyles({ variant: "bodySmall", weight: "semibold" }),
          "flex min-h-touch items-center gap-2.5 self-start rounded-sm web:hover:text-accent",
          focusRingStyles,
        )}
      >
        <SiteIcon name="arrow-left" className="size-4.5" />
        {COPY.back}
      </Link>
      <SectionHeading as="h1" id={HEADING_ID} className="max-w-5xl">
        {article.title}
      </SectionHeading>
      <p className={textStyles({ tone: "body" })}>
        {`${article.topic}. ${COPY.minutes(article.minutes)}`}
      </p>
    </Band>
  );
}

/** The words, in one column as wide as a line is easy to read. */
function ArticleWords({ article }: { readonly article: Article }) {
  return (
    <Band ground="paper" className="md:py-16 xl:py-20">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <p className={WORDS}>{article.opening}</p>
        {article.parts.map(({ title, paragraphs }) => (
          <section key={title} className="flex flex-col gap-4">
            <h2 className={cn(textStyles({ variant: "heading" }), "mt-4.5 text-3xl xl:text-4xl")}>
              {title}
            </h2>
            {paragraphs.map((paragraph) => (
              <p key={paragraph} className={WORDS}>
                {paragraph}
              </p>
            ))}
          </section>
        ))}
        <p className={cn(textStyles({ tone: "body" }), "mt-5 border-t border-subtle pt-4.5")}>
          {article.author}
        </p>
      </div>
    </Band>
  );
}

export interface ArticlePageProps {
  readonly article: Article;
  /** Up to three others. */
  readonly next: readonly Article[];
}

/** One article (AsArticle): its photograph, its words in one easy column, who wrote it, and three to read next. */
export function ArticlePage({ article, next }: ArticlePageProps) {
  return (
    <>
      <article aria-labelledby={HEADING_ID}>
        <ArticleHead article={article} />
        <Photo name={article.photo} lazy={false} className="h-72 md:h-112 xl:h-130" />
        <ArticleWords article={article} />
      </article>
      {next.length > 0 ? (
        <Band labelledBy="read-next" className="gap-7 xl:py-20">
          <SectionHeading id="read-next">{COPY.next}</SectionHeading>
          <ul className="grid gap-x-5 gap-y-9 md:grid-cols-3">
            {next.map((other) => (
              <li key={other.slug}>
                <ArticleTile {...other} />
              </li>
            ))}
          </ul>
        </Band>
      ) : null}
      <ClosingBand headingId="article-closing" second={null} />
    </>
  );
}
