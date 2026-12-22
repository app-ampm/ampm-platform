import { useRouter, type Href } from "expo-router";
import { View } from "react-native";

import { useHotelProposals } from "@ampm/api-client";
import { clientAmount, formatDay, type HotelEnquiryClientView } from "@ampm/core";
import { Button, Card, Text, formatMoney } from "@ampm/ui";

import { endedLine } from "../consultancy/proposal.format";
import type { NextStep } from "./next-step";

interface StepWords {
  readonly title: string;
  readonly body: string;
  readonly button: string;
  readonly href: Href;
}

function StepCard({
  title,
  body,
  button,
  href,
  className,
}: StepWords & { readonly className?: string | undefined }) {
  const router = useRouter();
  return (
    <Card tone="gold" padding="lg" className={className} testID="next-step">
      <View className="flex-1 gap-2.5">
        <Text variant="label" tone="primary" className="lg:text-base">
          Next step
        </Text>
        <Text variant="heading" className="text-3xl">
          {title}
        </Text>
        <Text tone="primary" weight="semibold" className="lg:text-lg">
          {body}
        </Text>
      </View>
      <Button fullWidth onPress={() => router.push(href)} className="mt-5" testID="next-step-go">
        {button}
      </Button>
    </Card>
  );
}

interface ProposalStepProps {
  readonly enquiry: HotelEnquiryClientView;
  readonly hotelName: string | null;
  readonly className?: string | undefined;
}

/** The proposal that waits for an answer: its price and how long the hotel holds it, or held it, once they load. */
function ProposalStep({ enquiry, hotelName, className }: ProposalStepProps) {
  const proposals = useHotelProposals(enquiry.id, { status: "shared" });
  const shared = proposals.data?.items[0];
  const price = shared
    ? `${formatMoney(clientAmount(shared.clientTotal.minor, shared.clientTotal.currency)).text} for your dates.`
    : "The hotel’s price for your dates, and what it includes.";
  const ended = shared ? endedLine(shared, new Date()) : null;
  const held = shared?.validUntil ? ` They’ll hold it until ${formatDay(shared.validUntil)}.` : "";
  return (
    <StepCard
      title={hotelName ? `Read the ${hotelName} proposal` : "Read your proposal"}
      body={ended ?? `${price}${held}`}
      button="Read it"
      href={`/portal/requests/${enquiry.id}`}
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
  readonly className?: string | undefined;
}

/** The home's gold card: the one thing worth doing next, and the way to it. */
export function NextStepCard({ step, className }: NextStepCardProps) {
  if (step.kind === "proposal")
    return <ProposalStep enquiry={step.enquiry} hotelName={step.hotelName} className={className} />;
  if (step.kind === "save") return <StepCard {...SAVE_STEP} className={className} />;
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
      className={className}
    />
  );
}
