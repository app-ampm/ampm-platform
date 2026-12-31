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
    <Panel title={current ? "Earlier prices" : "Prices so far"} testID="vendor-earlier-prices">
      {earlier.map((price) => {
        const comment = price.approval.answers.at(-1)?.comment;
        return (
          <Stack key={price.id} gap={1} className="border-t border-subtle pt-3.5">
            <Text
              weight="semibold"
              tone="primary"
              className="text-md"
            >{`${priceText(price)}, version ${price.versionNumber}`}</Text>
            <Text className="text-sm">{priceStory(price, now)}</Text>
            {comment ? <Text className="text-sm">{`“${comment}”`}</Text> : null}
            <PriceFile projectId={projectId} price={price} />
          </Stack>
        );
      })}
    </Panel>
  );
}
