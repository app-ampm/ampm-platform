import type { ClientWeddingDetail } from "@ampm/core";
import { formatDayRange } from "@ampm/core";
import { Row, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { AskAmpmButton } from "@/features/chat/ask-ampm-button";
import { guestWords } from "@/features/wedding-functions/functions.format";
import { areDatesOpen } from "@/features/weddings/dates-open";
import { useIsChatClient } from "@/navigation/client-chat";

/** "250 guests", and that it is a guess while nobody has confirmed it. */
function guestFact({ guestEstimate, guestEstimateConfirmed }: ClientWeddingDetail) {
  if (guestEstimate === null) return { value: "Not known yet" };
  return {
    value: guestWords(guestEstimate),
    detail: guestEstimateConfirmed ? undefined : "An estimate for now",
  };
}

function factsOf(wedding: ClientWeddingDetail): readonly FactRow[] {
  return [
    {
      key: "dates",
      label: "Dates",
      value: formatDayRange(wedding.dateFrom, wedding.dateTo),
      detail: areDatesOpen(wedding) ? "Not fixed yet, they may still move" : undefined,
    },
    { key: "place", label: "Place", value: wedding.destination?.name ?? "Not chosen yet" },
    { key: "guests", label: "Guests", ...guestFact(wedding) },
  ];
}

const numberOf = ({ code }: ClientWeddingDetail): FactRow => ({
  key: "code",
  label: "Number",
  value: code,
  detail: "Give it when you call AMPM",
});

/**
 * What is settled of the wedding (CP-21), and where to say that something of it is not right: the family
 * changes nothing here, AMPM does it for them. On the sample wedding a demo looks around (D-316) there is
 * nobody to ring and nothing to put right.
 */
export function WeddingFacts({ wedding }: { readonly wedding: ClientWeddingDetail }) {
  const isTheirs = useIsChatClient();
  const facts = factsOf(wedding);
  return (
    <Panel title="The wedding" testID="own-wedding-facts">
      <FactRows items={isTheirs ? [...facts, numberOf(wedding)] : facts} />
      {isTheirs ? (
        <Row gap={3} justify="between" wrap className="border-t border-subtle pt-3">
          <Text tone="muted" className="min-w-36 flex-1 text-md">
            Something changed, or isn’t right?
          </Text>
          <AskAmpmButton about={{ projectId: wedding.id }} look="link" label="Tell AMPM" />
        </Row>
      ) : null}
    </Panel>
  );
}
