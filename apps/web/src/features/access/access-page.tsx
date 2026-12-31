import Link from "next/link";

import type { PlanPublicView } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import {
  Band,
  DEMO_HREF,
  ENQUIRY_HREF,
  PhotoOpening,
  REFUNDS_HREF,
  RuledRows,
  SectionHeading,
  TERMS_HREF,
  textLinkStyles,
} from "@/components/site";
import { planPriceText, planTermText } from "@/features/how-it-works/plan-price";

import {
  ACCESS_COPY as COPY,
  ACCESS_QUESTIONS,
  ACCESS_STEPS,
  DEMO_INCLUDES,
  DISCOVERY_INCLUDES,
} from "./access-content";
import { WayCard, type WayCardProps } from "./way-card";

const HEADING_ID = "access-heading";
const REQUEST = { label: COPY.requestAccess, href: ENQUIRY_HREF } as const;

const isDiscovery = (plan: PlanPublicView): boolean => plan.planType === "hotel_discovery";

/** "For one month.", or nothing about the length of a plan that has none. */
function termSentence(plan: PlanPublicView): string {
  const term = planTermText(plan);
  return term ? `${term.charAt(0).toUpperCase()}${term.slice(1)}.` : "";
}

/** A card for every hotel discovery plan on sale, or one that says to ask. */
function planCards(plans: readonly PlanPublicView[] | null): readonly WayCardProps[] {
  const onSale = (plans ?? []).filter(isDiscovery);
  if (onSale.length === 0)
    return [
      {
        name: COPY.discovery,
        price: COPY.onRequest,
        text: COPY.onRequestText,
        includes: DISCOVERY_INCLUDES,
        action: REQUEST,
      },
    ];
  return onSale.map((plan) => ({
    name: plan.name,
    price: planPriceText(plan),
    text: termSentence(plan),
    includes: DISCOVERY_INCLUDES,
    action: REQUEST,
  }));
}

/** The plans on sale and the free demo, side by side. */
function Ways({ plans }: AccessPageProps) {
  return (
    <Band labelledBy="access-ways" className="gap-6 md:py-16 xl:py-18">
      <h2 id="access-ways" className="sr-only">
        {COPY.plansLabel}
      </h2>
      <ul className="grid gap-5 lg:grid-cols-2">
        {planCards(plans).map((card, index) => (
          <WayCard key={card.name} {...card} isFirst={index === 0} />
        ))}
        <WayCard
          name={COPY.demo}
          price={COPY.free}
          text={COPY.demoText}
          includes={DEMO_INCLUDES}
          action={{ label: COPY.openDemo, href: DEMO_HREF }}
        />
      </ul>
      <p className="flex gap-6">
        <Link href={TERMS_HREF} className={cn(textLinkStyles("body"), "text-sm")}>
          {COPY.terms(plans?.find(isDiscovery)?.termsVersion ?? null)}
        </Link>
        <Link href={REFUNDS_HREF} className={cn(textLinkStyles("body"), "text-sm")}>
          {COPY.refunds}
        </Link>
      </p>
    </Band>
  );
}

export interface AccessPageProps {
  /** The plans on sale, cheapest first, read when the page renders; null when the API could not say. */
  readonly plans: readonly PlanPublicView[] | null;
}

/**
 * PUB-07, the ways to get access (AsAccess): the plans on sale (TW-92) and the free demo, how a family gets in, and what
 * people ask. No checkout here (W-15): a client buys in the portal once AMPM has opened their account.
 */
export function AccessPage({ plans }: AccessPageProps) {
  return (
    <>
      <PhotoOpening
        photo="lake"
        frame={{ left: 70, top: 46 }}
        headingId={HEADING_ID}
        heading={
          <SectionHeading as="h1" id={HEADING_ID} className="max-w-4xl">
            {COPY.title}
          </SectionHeading>
        }
      >
        <p className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>{COPY.lead}</p>
      </PhotoOpening>
      <Ways plans={plans} />
      <Band ground="paper" labelledBy="access-steps" className="gap-8 md:gap-10 xl:py-21">
        <SectionHeading id="access-steps">{COPY.stepsTitle}</SectionHeading>
        <RuledRows rows={ACCESS_STEPS} />
      </Band>
      <Band labelledBy="access-questions" className="gap-8 md:gap-10 xl:py-21">
        <SectionHeading id="access-questions">{COPY.questionsTitle}</SectionHeading>
        <RuledRows rows={ACCESS_QUESTIONS} />
      </Band>
    </>
  );
}
