import type { PlanPublicView } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import {
  ArchImage,
  SectionHeading,
  bandGroundStyles,
  siteColumnStyles,
  siteGutterStyles,
} from "@/components/site";

import type { StagePlan } from "./how-it-works-content";
import { planPriceText, planTermText } from "./plan-price";
import { Price } from "./price";

interface StageListProps {
  readonly title: string;
  readonly items: readonly string[];
  readonly className?: string | undefined;
}

/** "You get" or "AMPM does": a check before every line. */
function StageList({ title, items, className }: StageListProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <h3
        className={cn(
          textStyles({ tone: "accent", weight: "extrabold" }),
          "sr-only md:not-sr-only",
        )}
      >
        {title}
      </h3>
      <ul className="flex flex-col">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-3 py-1.5 lg:py-2">
            <SiteIcon name="check" className="mt-0.5 size-5 shrink-0 text-accent" />
            <span className={cn(textStyles({ weight: "semibold" }), "lg:text-lg")}>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface StageBandProps {
  readonly stage: StagePlan;
  /** The plan on sale for this stage, when it has one and the API could say. */
  readonly plan: PlanPublicView | null;
  /** The arch stands to the right of the words from a tablet; above them on a phone either way. */
  readonly isArchLast: boolean;
}

/**
 * One stage from edge to edge in its own colour: its arch, its number and name, the price where it is
 * sold on its own, how it is paid for, and what each side does. A phone keeps to what the client gets.
 */
export function StageBand({ stage, plan, isArchLast }: StageBandProps) {
  return (
    <li className={cn(bandGroundStyles({ ground: stage.ground }), siteGutterStyles)}>
      <div
        className={cn(
          siteColumnStyles,
          "gap-6 py-11 md:items-center md:gap-10 md:py-18 xl:gap-18",
          isArchLast ? "md:flex-row-reverse" : "md:flex-row",
        )}
      >
        <ArchImage
          name={stage.scene}
          width={360}
          height={400}
          edge={stage.ground === "wedding" ? "pearl" : "gold"}
          className="h-auto w-56 max-w-full self-center md:w-64 lg:w-80 xl:w-auto"
        />
        <div className="flex min-w-0 flex-col gap-3.5 md:flex-1 md:gap-4.5">
          <SectionHeading>{`${stage.number}. ${stage.title}`}</SectionHeading>
          {plan ? <Price amount={planPriceText(plan)} term={planTermText(plan)} /> : null}
          <p className={cn(textStyles({ tone: "body" }), "max-w-xl md:text-lg")}>{stage.terms}</p>
          <div className="flex flex-col gap-6 md:pt-2 lg:grid lg:grid-cols-2 lg:gap-10">
            <StageList title="You get" items={stage.youGet} />
            <StageList title="AMPM does" items={stage.ampmDoes} className="hidden md:flex" />
          </div>
        </div>
      </div>
    </li>
  );
}
