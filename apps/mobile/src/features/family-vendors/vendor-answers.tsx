import { Button, Row, Stack } from "@ampm/ui";

import { ChooseVendor } from "./choose-vendor";
import { isShortlisted, type Offer } from "./family-works";
import { NotForUs } from "./not-for-us";
import { useVendorChoice } from "./use-vendor-choice";
import { WhoChooses } from "./who-chooses";

export interface VendorAnswersProps {
  readonly projectId: string;
  readonly offer: Offer;
}

/**
 * What the family can say of a vendor before there is a price to answer: yes, for later, or no (AC-08.4); for
 * somebody who can't choose, who does. Nothing once they are settled.
 *
 *   <VendorAnswers projectId={wedding.id} offer={offer} />
 */
export function VendorAnswers({ projectId, offer }: VendorAnswersProps) {
  const { shortlist, isShortlisting } = useVendorChoice(projectId, offer);
  const { canDecide, standing } = offer.option;
  if (!canDecide)
    return <WhoChooses projectId={projectId} work={{ open: standing === "open" ? [offer] : [] }} />;
  return (
    <Stack gap={2.5}>
      <ChooseVendor projectId={projectId} offer={offer} isMain />
      <Row gap={2.5}>
        {isShortlisted(offer) ? null : (
          <Button
            variant="secondary"
            icon="heart"
            loading={isShortlisting}
            onPress={() => shortlist(() => undefined)}
            className="flex-auto"
            testID="vendor-shortlist"
          >
            Shortlist
          </Button>
        )}
        <NotForUs projectId={projectId} offer={offer} />
      </Row>
    </Stack>
  );
}
