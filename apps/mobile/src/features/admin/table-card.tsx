import type { ReactNode } from "react";

import { Card } from "@ampm/ui";

export interface TableCardProps {
  /** A `DataTable`, or the rows of a phone's list. */
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * The paper card a team table stands on (Admin-People, Admin-History): close to the table's own cells, so
 * the columns start where the page's other cards start their words.
 *
 *   <TableCard testID="audit-table"><DataTable … /></TableCard>
 */
export function TableCard({ children, testID }: TableCardProps) {
  return (
    <Card
      tone="paper"
      padding="none"
      className="px-2.5 py-2 md:rounded-3xl md:px-4 md:pb-3 md:pt-4"
      testID={testID}
    >
      {children}
    </Card>
  );
}
