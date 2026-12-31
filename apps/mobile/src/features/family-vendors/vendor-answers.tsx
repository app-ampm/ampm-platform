import { Button, Row, Stack } from "@ampm/ui";

import { CHANGES_BUTTON } from "@/features/approvals/answer-look";

import { ChooseVendor } from "./choose-vendor";
import { isShortlisted, priceOn, type Offer } from "./family-works";
import { NotForUs } from "./not-for-us";
import { PriceAnswers } from "./price-answers";
import { useVendorChoice } from "./use-vendor-choice";
import { WhoChooses } from "./who-chooses";

export interface VendorAnswersProps {
  readonly projectId: string;
  readonly offer: Offer;
  /** `stack` on the price's card, one under another; `row` at a phone's foot, the others side by side under the yes. */
  readonly look: "stack" | "row";
}

/** Keeps them for later, while there is no price to answer. */
function ForLater({ projectId, offer, look }: VendorAnswersProps) {
  const { shortlist, isShortlisting } = useVendorChoice(projectId, offer);
  if (isShortlisted(offer)) return null;
  return (
    <Button
      {...CHANGES_BUTTON[look]}
      loading={isShortlisting}
      onPress={() => shortlist(() => undefined)}
      testID="vendor-shortlist"
    >
      Shortlist
    </Button>
  );
}

/** Before there is a price to answer: yes, for later, or no (AC-08.4). */
function ChoiceAnswers(props: VendorAnswersProps) {
  const { projectId, offer, look } = props;
  const { canDecide, standing } = offer.option;
  if (!canDecide)
    return <WhoChooses projectId={projectId} work={{ open: standing === "open" ? [offer] : [] }} />;
  const others = (
    <>
      <ForLater {...props} />
      <NotForUs projectId={projectId} offer={offer} look={look} />
    </>
  );
  return (
    <Stack gap={2.5}>
      <ChooseVendor projectId={projectId} offer={offer} isMain />
      {look === "row" ? <Row gap={2.5}>{others}</Row> : others}
    </Stack>
  );
}

/**
 * What the family can say of a vendor: to its price where one waits, and before that of the vendor itself; for somebody
 * who can't choose, who does. Nothing once they are settled.
 *
 *   <VendorAnswers projectId={wedding.id} offer={offer} look="stack" />
 */
export function VendorAnswers(props: VendorAnswersProps) {
  const price = priceOn(props.offer);
  if (price?.standing === "waiting") return <PriceAnswers {...props} price={price} />;
  return <ChoiceAnswers {...props} />;
}
