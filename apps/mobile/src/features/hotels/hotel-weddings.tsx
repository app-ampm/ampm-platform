import { View } from "react-native";

import { figureText, type WeddingReferenceClientItem } from "@ampm/core";
import { Columns, Text } from "@ampm/ui";

function WeddingRow({ reference }: { readonly reference: WeddingReferenceClientItem }) {
  const { eventYear, guestCount, descriptionClient } = reference;
  const guests = guestCount === null ? null : `${figureText(guestCount)} guests`;
  return (
    <View
      role="listitem"
      className="flex-row items-baseline gap-5 border-t border-subtle py-4 md:gap-7 md:py-4.5"
    >
      <Text
        variant="heading"
        accessibilityRole="text"
        tone="accent"
        className="w-16 md:w-24 md:text-4xl"
      >
        {eventYear}
      </Text>
      <View className="flex-1 md:flex-row md:items-baseline md:justify-between md:gap-7">
        <Text className="md:flex-1">{descriptionClient ?? "A wedding at this hotel."}</Text>
        {guests ? (
          <Text weight="semibold" tone="primary" className="text-md">
            {guests}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Earlier weddings at the hotel, shown only with the family's consent (GP-20). */
export function HotelWeddings({
  references,
}: {
  readonly references: readonly WeddingReferenceClientItem[];
}) {
  return (
    <Columns ratios={[1, 1.7]} gap={18} stackedGap={4.5} align="start" testID="hotel-weddings">
      <View className="gap-2.5 lg:gap-3.5">
        <Text variant="title" aria-level={2} className="lg:text-6xl">
          Weddings held here
        </Text>
        <Text>Shared with each family’s permission.</Text>
      </View>
      <View accessibilityRole="list" className="border-b border-subtle">
        {references.map((reference) => (
          <WeddingRow key={reference.id} reference={reference} />
        ))}
      </View>
    </Columns>
  );
}
