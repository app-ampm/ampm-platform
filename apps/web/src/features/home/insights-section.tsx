import Link from "next/link";

import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";

import { Band, SectionHeading } from "@/components/site";
import type { Article } from "@/features/insights/articles";
import { articleHref } from "@/features/insights/insights-content";

import { HOME_COPY } from "./home-content";
import { INSIGHTS_HEADING_ID } from "./home-ids";

/** How many articles stand beside the heading. */
const SHOWN = 3;

/** The newest articles, once AMPM has written enough of them: a topic and a title each. */
export function InsightsSection({ articles }: { readonly articles: readonly Article[] }) {
  return (
    <Band
      labelledBy={INSIGHTS_HEADING_ID}
      className="gap-8 md:grid md:grid-cols-2 md:gap-x-14 xl:grid-cols-4"
    >
      <SectionHeading id={INSIGHTS_HEADING_ID} className="xl:text-5.5xl">
        {HOME_COPY.insights}
      </SectionHeading>
      {articles.slice(0, SHOWN).map(({ slug, topic, title }) => (
        <Link
          key={slug}
          href={articleHref(slug)}
          className={cn("group flex flex-col gap-3.5 border-t border-strong pt-5", focusRingStyles)}
        >
          <span className={textStyles({ variant: "caption", tone: "accent", weight: "semibold" })}>
            {topic}
          </span>
          <span
            className={cn(textStyles({ variant: "heading" }), "text-3xl group-hover:text-accent")}
          >
            {title}
          </span>
        </Link>
      ))}
    </Band>
  );
}
