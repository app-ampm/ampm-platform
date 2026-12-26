import { indiaDay, type ClosingList } from "@ampm/core";
import { Card, Columns, Text } from "@ampm/ui";

import { closingDays } from "./closing.format";

/**
 * What happens as a wedding is closed, until when its family reads it, and what comes after (Admin-Closing, D-427).
 *
 *   <ClosingDays list={list} />
 */
export function ClosingDays({
  list,
}: {
  readonly list: Pick<ClosingList, "closedOn" | "readUntil">;
}) {
  return (
    <Columns at="md" gap={3.5} testID="closing-days">
      {closingDays(list, indiaDay(new Date())).map(({ key, when, what }) => (
        <Card key={key} tone="night" className="h-full gap-1 rounded-xl p-4.5 md:rounded-3xl">
          <Text weight="bold" tone="accent">
            {when}
          </Text>
          <Text>{what}</Text>
        </Card>
      ))}
    </Columns>
  );
}
