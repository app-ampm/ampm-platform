import { clientAmount, formatShortDay, type ClientVendorProposal } from "@ampm/core";
import { MoneyText, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { TickedList } from "@/components/ticked-list";
import { dueLabel } from "@/features/approvals/approvals.format";

import { noPriceLine, priceStory } from "./family-vendors.format";
import { hasPriceEnded, priceOn, type Offer } from "./family-works";
import { PriceAnswers } from "./price-answers";
import { PriceFile } from "./price-file";
import { VendorAnswers } from "./vendor-answers";

export interface VendorPriceProps {
  readonly projectId: string;
  readonly offer: Offer;
}

/** When a yes is wanted by, or that it is agreed, or that it is over. */
function Standing({ price }: { readonly price: ClientVendorProposal }) {
  const now = new Date();
  if (price.standing === "accepted") return <Text tone="muted">{priceStory(price, now)}</Text>;
  const isEnded = hasPriceEnded(price, now);
  return (
    <Row>
      <StatusChip
        label={isEnded ? "This price has ended" : dueLabel(price.approval.answerBy, now)}
        tone={isEnded ? "danger" : "info"}
        icon="clock"
        testID="vendor-price-due"
      />
    </Row>
  );
}

/** What they pay and what is in it, in the words AMPM shared. */
function Shared({ projectId, price }: { readonly projectId: string; price: ClientVendorProposal }) {
  const { amount, title, description, inclusions, validUntil, standing } = price;
  return (
    <>
      <Stack gap={1.5}>
        <MoneyText
          amount={clientAmount(amount.minor)}
          variant="display"
          testID="vendor-price-amount"
        />
        <Text weight="semibold">{title}</Text>
        <Standing price={price} />
      </Stack>
      <TickedList items={inclusions} testID="vendor-price-inclusions" />
      {description ? <Text>{description}</Text> : null}
      {validUntil && standing === "waiting" && !hasPriceEnded(price, new Date()) ? (
        <Text tone="muted">{`We can hold this price until ${formatShortDay(validUntil, new Date())}.`}</Text>
      ) : null}
      <PriceFile projectId={projectId} price={price} />
    </>
  );
}

/**
 * What a vendor costs the family and their answer to it (CP-27, AC-09.2, D-333). While AMPM has no price, the answer
 * is about the vendor alone. Never what the vendor asked, or what AMPM adds.
 *
 *   <VendorPrice projectId={wedding.id} offer={offer} />
 */
export function VendorPrice({ projectId, offer }: VendorPriceProps) {
  const price = priceOn(offer);
  const { standing } = offer.option;
  const isOver = standing === "declined" || standing === "withdrawn";
  // With no price and no answer to give there is nothing to say of one.
  if (!price && isOver) return null;
  return (
    <Panel title="The price" className="gap-4" testID="vendor-price">
      {price ? <Shared projectId={projectId} price={price} /> : <Text>{noPriceLine(offer)}</Text>}
      {price?.standing === "waiting" ? (
        <PriceAnswers projectId={projectId} offer={offer} price={price} />
      ) : (
        <VendorAnswers projectId={projectId} offer={offer} />
      )}
    </Panel>
  );
}
