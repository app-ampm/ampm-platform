import type { ClientVendorOption } from "@ampm/core";
import { CheckList, Section, Text } from "@ampm/ui";

import { placeLine } from "./family-vendors.format";
import { priceOn, type Offer } from "./family-works";

/**
 * What a vendor would do for this wedding, and what the price that stands holds (AVendorOffer).
 *
 *   <WhatYouGet offer={offer} />
 */
export function WhatYouGet({ offer }: { readonly offer: Offer }) {
  const { description, inclusions = [] } = priceOn(offer) ?? {};
  return (
    <Section title="What you get" testID="vendor-gets">
      <Text>{offer.option.scopeText}</Text>
      {description ? <Text>{description}</Text> : null}
      {inclusions.length > 0 ? (
        <CheckList items={inclusions} size="lg" testID="vendor-price-inclusions" />
      ) : null}
    </Section>
  );
}

/**
 * Who a vendor is, as AMPM tells the family (CP-27); nothing while there are no words for them.
 *
 *   <VendorAbout option={offer.option} />
 */
export function VendorAbout({ option: { vendor } }: { readonly option: ClientVendorOption }) {
  const place = placeLine(vendor);
  if (!vendor.description && !place) return null;
  return (
    <Section title="About them" testID="vendor-about">
      {vendor.description ? <Text>{vendor.description}</Text> : null}
      {place ? <Text className="text-md">{place}</Text> : null}
    </Section>
  );
}
