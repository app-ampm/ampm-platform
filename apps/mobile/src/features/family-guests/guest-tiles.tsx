import type { ClientGuestNumbers } from "@ampm/core";
import { Card, Grid, Text } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { guestTiles } from "./family-guests.format";

/**
 * Whose guests those who come are, and how many of them are children, or how many households were asked (App-Guests).
 *
 *   <GuestTiles numbers={numbers} />
 */
export function GuestTiles({ numbers }: { readonly numbers: ClientGuestNumbers }) {
  const { isWide } = useWindowClass();
  const tiles = guestTiles(numbers, isWide);
  // Four would be too narrow for their words, side by side on a phone.
  const across = tiles.length > 3 ? 2 : 3;
  return (
    <Grid columns={{ base: across, md: across }} gap={2} testID="guests-tiles">
      {tiles.map(({ key, count, label }) => (
        <Card
          key={key}
          tone="night"
          padding="none"
          accessible
          accessibilityLabel={`${count} ${label}`}
          className="items-center gap-0.5 rounded-lg px-2 py-3 md:items-start md:px-5 md:py-4"
          testID={`guests-tile-${key}`}
        >
          <Text variant="heading" accessibilityRole="none" className="md:text-4xl">
            {count}
          </Text>
          <Text
            weight="semibold"
            tone="muted"
            align={isWide ? "left" : "center"}
            className="text-sm"
          >
            {label}
          </Text>
        </Card>
      ))}
    </Grid>
  );
}
