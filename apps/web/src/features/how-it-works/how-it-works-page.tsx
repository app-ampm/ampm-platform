import Link from "next/link";

import type { PlanPublicView } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import {
  ACCESS_HREF,
  ClosingBand,
  ENQUIRY_HREF,
  PhotoOpening,
  SectionHeading,
  SplitBand,
  capsLinkStyles,
} from "@/components/site";

import { HOW_COPY as COPY, STAGES, type Stage } from "./how-it-works-content";
import { planPriceText, planTermText } from "./plan-price";

const HEADING_ID = "how-it-works-heading";

/** What the first stage costs, from the catalogue ("₹50,000 for one month"), or in words when it cannot say. */
function discoveryCosts(plan: PlanPublicView | null): string {
  if (!plan) return COPY.noPrice;
  return [planPriceText(plan), planTermText(plan)].filter(Boolean).join(" ");
}

function StageFacts({ costs, ampm }: { readonly costs: string; readonly ampm: string }) {
  const facts = [
    [COPY.costs, costs],
    [COPY.ampm, ampm],
  ] as const;
  return (
    <dl>
      {facts.map(([label, value]) => (
        <div key={label} className="flex flex-wrap gap-x-6 border-t border-subtle py-3.5">
          <dt className={cn(textStyles({ tone: "muted" }), "w-24 shrink-0 text-md lg:text-md")}>
            {label}
          </dt>
          <dd
            className={cn(textStyles({ weight: "semibold" }), "min-w-32 flex-1 text-md lg:text-md")}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface StageBandProps {
  readonly stage: Stage;
  readonly index: number;
  readonly discovery: PlanPublicView | null;
}

/** One stage: its photograph and its words, changing sides and grounds down the page. */
function StageBand({ stage, index, discovery }: StageBandProps) {
  const headingId = `stage-${index + 1}`;
  const isSecond = index % 2 === 1;
  return (
    <SplitBand
      photo={stage.photo}
      frame={stage.frame}
      side={isSecond ? "right" : "left"}
      ground={isSecond ? "ivory" : "night"}
      height="low"
      labelledBy={headingId}
      className="gap-4.5 xl:gap-4.5"
    >
      <SectionHeading id={headingId}>{stage.title}</SectionHeading>
      <p className={cn(textStyles(), "text-lg lg:text-lg")}>{stage.text}</p>
      <StageFacts costs={stage.costs ?? discoveryCosts(discovery)} ampm={stage.ampm} />
      {stage.costs === null ? (
        <Link href={ACCESS_HREF} className={capsLinkStyles}>
          {COPY.access}
        </Link>
      ) : null}
    </SplitBand>
  );
}

export interface HowItWorksPageProps {
  /** The cheapest hotel discovery plan on sale, or null when there is none or the API could not say. */
  readonly discovery: PlanPublicView | null;
}

/** PUB-02, how it works (AsHow): three stages that each stand alone, what each costs and what AMPM does in it. */
export function HowItWorksPage({ discovery }: HowItWorksPageProps) {
  return (
    <>
      <PhotoOpening
        photo="pavilion"
        frame={{ left: 40, top: 56 }}
        headingId={HEADING_ID}
        heading={
          <SectionHeading as="h1" id={HEADING_ID} className="max-w-4xl">
            {COPY.title}
          </SectionHeading>
        }
      >
        <p className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>{COPY.lead}</p>
      </PhotoOpening>
      {STAGES.map((stage, index) => (
        <StageBand key={stage.title} stage={stage} index={index} discovery={discovery} />
      ))}
      <ClosingBand
        headingId="how-closing"
        title={COPY.closingTitle}
        body={COPY.closingText}
        action={{ label: COPY.ask, href: ENQUIRY_HREF }}
      />
    </>
  );
}
