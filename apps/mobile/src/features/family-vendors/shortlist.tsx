import { View } from "react-native";

import { FilterChip, filterChipStyles, Icon, Text } from "@ampm/ui";

import { isShortlisted, type Offer } from "./family-works";
import { useVendorChoice } from "./use-vendor-choice";

export interface ShortlistProps {
  readonly projectId: string;
  readonly offer: Offer;
}

/** That one is on their shortlist, brown with a gold tick. It says so and takes no press: a no is what takes it off. */
export function OnShortlist({ offer }: Pick<ShortlistProps, "offer">) {
  if (!isShortlisted(offer)) return null;
  return (
    <View className={filterChipStyles({ selected: true })}>
      <Icon name="check" size="sm" tone="accent" />
      <Text weight="semibold" tone="primary" className="text-sm">
        On your shortlist
      </Text>
    </View>
  );
}

/**
 * Keeps a vendor for later, on their shortlist (AC-08.4); nothing once it is there.
 *
 *   <Shortlist projectId={wedding.id} offer={offer} />
 */
export function Shortlist({ projectId, offer }: ShortlistProps) {
  const { shortlist, isShortlisting } = useVendorChoice(projectId, offer);
  if (isShortlisted(offer)) return null;
  return (
    <FilterChip
      label="Shortlist"
      disabled={isShortlisting}
      onPress={() => shortlist(() => undefined)}
      accessibilityLabel={`Put ${offer.option.vendor.name} on your shortlist`}
      testID="vendor-shortlist"
    />
  );
}
