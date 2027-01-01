import type { Href } from "expo-router";
import { View } from "react-native";

import { useHotelProposals } from "@ampm/api-client";
import { clientAmount } from "@ampm/core";
import { Button, Card, Text, cn, formatMoney } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { isAnswerDue, type NextStep } from "./next-step";
import { answerDue, savedStatus } from "./saved-status.format";

interface StepWords {
  /** The line over the title, where it says when: "Needs your answer by 5 January". */
  readonly label?: string | undefined;
  readonly title: string;
  readonly body: string;
  readonly button: string;
  readonly href: Href;
}

/** `card` (default) in a column of its own; `band` across a wide page, the button at its right. */
type StepLook = "card" | "band";

export interface StepCardProps extends StepWords {
  readonly look?: StepLook | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

/** The ivory card of a home: when, what, and the one dark button (AHomeSub, AWedding). */
export function StepCard({
  label,
  title,
  body,
  button,
  href,
  look = "card",
  className,
  testID = "next-step",
}: StepCardProps) {
  const link = usePageLink();
  const isBand = look === "band";
  return (
    <Card
      tone="ivory"
      padding="none"
      className={cn(
        "p-5 md:px-9 md:py-8",
        isBand && "md:flex-row md:items-center md:gap-9",
        className,
      )}
      testID={testID}
    >
      <View className={cn("grow", isBand && "md:min-w-0 md:flex-1")}>
        {label ? (
          <Text variant="label" weight="bold" tone="primary" className="pb-2.5 lg:text-md">
            {label}
          </Text>
        ) : null}
        <Text variant="heading" className="font-display-semibold md:text-5xl">
          {title}
        </Text>
        <Text tone="primary" className="pt-3 text-md">
          {body}
        </Text>
      </View>
      <Button
        size="lg"
        fullWidth={!isBand}
        {...link(href)}
        className={isBand ? "mt-5 md:mt-0" : "mt-5"}
        testID="next-step-go"
      >
        {button}
      </Button>
    </Card>
  );
}

type ProposalStepOf = Extract<NextStep, { readonly kind: "proposal" }>;

interface ProposalStepProps {
  readonly step: ProposalStepOf;
  readonly look?: StepLook | undefined;
  readonly className?: string | undefined;
}

/** "Read the Lake Pavilion proposal": a name that begins with "The" doesn't say it twice. */
const readTitle = (name: string | null): string =>
  name ? `Read the ${name.replace(/^the\s+/i, "")} proposal` : "Read your proposal";

/** That one card can't show them all. */
function othersLine(others: number): string | null {
  if (others === 0) return null;
  return others === 1
    ? "One more proposal waits for you."
    : `${others} more proposals wait for you.`;
}

/** The offer in a line: its price once that loads, how long the hotel holds it, and what else waits. */
function useOfferLine({ enquiry, others }: ProposalStepOf): string {
  const now = new Date();
  const shared = useHotelProposals(enquiry.id, { status: "shared" }).data?.items[0];
  if (!isAnswerDue(enquiry, now)) return savedStatus(enquiry, now).line;
  const total = shared?.clientTotal;
  const price = total
    ? `${formatMoney(clientAmount(total.minor, total.currency)).text} for your dates.`
    : "The hotel’s price for your dates, and what it includes.";
  const held = enquiry.answerBy ? "They’ll hold it until then." : null;
  return [price, held, othersLine(others)].filter(Boolean).join(" ");
}

/** The proposal that needs an answer: when by, whose it is, and what it costs. */
function ProposalStep({ step, look, className }: ProposalStepProps) {
  const { enquiry, hotelName } = step;
  return (
    <StepCard
      label={answerDue(enquiry, new Date()) ?? undefined}
      title={readTitle(hotelName ?? enquiry.hotelName)}
      body={useOfferLine(step)}
      button="Read it"
      href={`/portal/requests/${enquiry.id}`}
      look={look}
      className={className}
    />
  );
}

const SAVE_STEP: StepWords = {
  title: "Keep the ones you like",
  body: "Press the heart on a hotel and it waits here, ready to compare.",
  button: "Look at hotels",
  href: "/hotels",
};

export interface NextStepCardProps {
  readonly step: NextStep;
  readonly look?: StepLook | undefined;
  readonly className?: string | undefined;
}

/** The home's ivory card: the one thing worth doing next, and the way to it. */
export function NextStepCard({ step, look, className }: NextStepCardProps) {
  if (step.kind === "proposal")
    return <ProposalStep step={step} look={look} className={className} />;
  if (step.kind === "save") return <StepCard {...SAVE_STEP} look={look} className={className} />;
  const several = step.hotelIds.length > 1;
  return (
    <StepCard
      title="Ask if they have your dates"
      body={`We ask the ${several ? "hotels" : "hotel"} for you, then write back here with the answer and the price.`}
      button="Ask AMPM"
      href={{
        pathname: "/portal/requests/new",
        params: { hotelIds: step.hotelIds.join(",") },
      }}
      look={look}
      className={className}
    />
  );
}
