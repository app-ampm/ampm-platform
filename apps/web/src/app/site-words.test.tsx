import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { SiteFrame } from "@/components/site";
import { AboutPage } from "@/features/about/about-page";
import { AccessPage } from "@/features/access/access-page";
import { AmpmversePage } from "@/features/ampmverse/ampmverse-page";
import { DestinationPage } from "@/features/destinations/destination-page";
import { PUBLIC_DESTINATIONS, UDAIPUR_PAGE } from "@/features/destinations/destinations.fixtures";
import { DestinationsPage } from "@/features/destinations/destinations-page";
import { ExpertisePage } from "@/features/expertise/expertise-page";
import { HomePage } from "@/features/home/home-page";
import { HotelConsultancyPage } from "@/features/hotel-consultancy/hotel-consultancy-page";
import { HowItWorksPage } from "@/features/how-it-works/how-it-works-page";
import { DISCOVERY_PLAN } from "@/features/how-it-works/plan.fixtures";
import { ArticlePage } from "@/features/insights/article-page";
import { ARTICLES } from "@/features/insights/articles";
import { LEGAL_SAMPLES } from "@/features/legal/legal-samples";
import { REFUND_STATEMENT } from "@/features/legal/refund-statement";
import { CASE_STUDIES } from "@/features/our-work/case-studies";
import { CaseStudyPage } from "@/features/our-work/case-study-page";

import AccessHelpPage, { metadata as accessHelpMetadata } from "./access-help/page";

/*
 * The boards mark every fact AMPM still owes with square brackets: "[Phone number]", "[Name]". None may reach a page
 * (docs/design/dusk.md): a line without its fact is left out. CI runs this before anything is built or put live.
 */
const PAGES: readonly (readonly [string, ReactNode])[] = [
  ["home", <HomePage key="home" destinations={PUBLIC_DESTINATIONS} />],
  ["about", <AboutPage key="about" />],
  ["hotel consultancy", <HotelConsultancyPage key="hotel" />],
  ["expertise", <ExpertisePage key="expertise" />],
  ["AMPMverse", <AmpmversePage key="verse" />],
  ["how it works", <HowItWorksPage key="how" discovery={DISCOVERY_PLAN} />],
  ["ways to get access", <AccessPage key="access" plans={[DISCOVERY_PLAN]} />],
  ["destinations", <DestinationsPage key="places" destinations={PUBLIC_DESTINATIONS} />],
  ["a destination", <DestinationPage key="place" destination={UDAIPUR_PAGE} />],
  ["access help", <AccessHelpPage key="help" />],
  ...CASE_STUDIES.map(
    (study) => [study.slug, <CaseStudyPage key={study.slug} study={study} />] as const,
  ),
  ...ARTICLES.map(
    (article) =>
      [article.slug, <ArticlePage key={article.slug} article={article} next={[]} />] as const,
  ),
];

/** What a reader sees or hears: the words between the tags, and the names of pictures and buttons. */
function wordsOf(html: string): string {
  const spoken = [...html.matchAll(/ (?:alt|aria-label|placeholder|title)="([^"]*)"/g)];
  return [html.replace(/<[^>]*>/g, " "), ...spoken.map((match) => match[1])].join(" ");
}

describe("no page shows a fact AMPM still owes", () => {
  it.each(PAGES)("%s", (_name, page) => {
    const words = wordsOf(renderToStaticMarkup(<SiteFrame>{page}</SiteFrame>));
    expect(words).not.toMatch(/[[\]]/);
  });

  it("the legal texts that stand in until AMPM publishes its own", () => {
    expect(JSON.stringify([LEGAL_SAMPLES, REFUND_STATEMENT]).match(/\[[A-Z][^"\]]*\]/)).toBeNull();
    expect(accessHelpMetadata.title).not.toMatch(/[[\]]/);
  });
});
