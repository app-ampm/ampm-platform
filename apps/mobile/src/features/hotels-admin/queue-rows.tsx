import { View } from "react-native";

import { ListItem, Stack, Text, useLayoutAt } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import type { HotelToCheck } from "./verification-queue.format";

export interface QueueRowsProps {
  readonly rows: readonly HotelToCheck[];
  readonly onPress: (row: HotelToCheck) => void;
}

/** How old it is and since when, with who checked it then where a row has the room. */
function Age({ row }: { readonly row: HotelToCheck }) {
  const isWide = useLayoutAt("md");
  return (
    <Stack align="end">
      <StatusMark label={row.age} tone={row.isGood ? "neutral" : "danger"} />
      {row.last ? (
        <Text tone="muted" className="text-xs">
          {isWide ? [row.last, row.by].filter(Boolean).join(", ") : row.last}
        </Text>
      ) : null}
    </Stack>
  );
}

/**
 * The hotels to ring, a row each (AChecks): what is to be checked there, how old it is and since when.
 *
 *   <QueueRows rows={hotelsToCheck(queue.items, new Date())} onPress={openRecord} />
 */
export function QueueRows({ rows, onPress }: QueueRowsProps) {
  return (
    <View testID="queue-table">
      <RowList>
        {rows.map((row) => (
          <ListItem
            key={row.key}
            tone="plain"
            title={row.hotelName}
            subtitle={row.what}
            trailing={<Age row={row} />}
            showChevron
            onPress={() => onPress(row)}
            accessibilityLabel={`${row.hotelName}. ${row.what}: ${[row.age, row.last].filter(Boolean).join(", ")}.`}
            testID={`queue-row-${row.key}`}
          />
        ))}
      </RowList>
    </View>
  );
}
