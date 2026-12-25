import { use, type ReactNode } from "react";

import { Card } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";
import { TeamLookContext } from "@/navigation/team-look";

export interface TableCardProps {
  /** A `DataTable`, or the rows of a phone's list. */
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * The paper card a team table stands on (Admin-People, Admin-History): close to the table's own cells, so
 * the columns start where the page's other cards start their words. In the team's new look the page itself.
 *
 *   <TableCard testID="audit-table"><DataTable … /></TableCard>
 */
export function TableCard({ children, testID }: TableCardProps) {
  const isOnPage = use(TeamLookContext) !== null;
  if (isOnPage) return <TablePanel testID={testID}>{children}</TablePanel>;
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
