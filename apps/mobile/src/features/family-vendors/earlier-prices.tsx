import { Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { priceStory, priceText } from "./family-vendors.format";
import { priceOn, type Offer } from "./family-works";
import { PriceFile } from "./price-file";

export interface EarlierPricesProps {
  readonly projectId: string;
  readonly offer: Offer;
}

/**
 * The prices that no longer stand, with what the family said to each and the words they sent; nothing while there are
 * none.
 *
 *   <EarlierPrices projectId={wedding.id} offer={offer} />
 */
export function EarlierPrices({ projectId, offer }: EarlierPricesProps) {
  const current = priceOn(offer);
  const earlier = offer.versions.filter((version) => version !== current);
  if (earlier.length === 0) return null;
  const now = new Date();
  return (
    <Panel
      title={current ? "Earlier prices" : "Prices so far"}
      tone="night"
      testID="vendor-earlier-prices"
    >
      {earlier.map((price) => {
        const comment = price.approval.answers.at(-1)?.comment;
        return (
          <Stack key={price.id} gap={1}>
            <Text weight="bold">{`${priceText(price)}, version ${price.versionNumber}`}</Text>
            <Text tone="muted">{priceStory(price, now)}</Text>
            {comment ? <Text tone="muted">{`“${comment}”`}</Text> : null}
            <PriceFile projectId={projectId} price={price} />
          </Stack>
        );
      })}
    </Panel>
  );
}
