import { use, type ReactNode } from "react";

import { Card, Skeleton, Stack } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";
import { TeamLookContext } from "@/navigation/team-look";

export interface TableCardProps {
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * The paper card a hotel table lies on (Admin-Hotels, Admin-Checks, Admin-Forms, Admin-Files): the page's
 * list, with the table's own cells reaching its edge. In the team's new look the page itself (`TablePanel`).
 *
 *   <TableCard testID="hotels-table"><DataTable … /></TableCard>
 */
export function TableCard({ children, testID }: TableCardProps) {
  const isOnPage = use(TeamLookContext) !== null;
  if (isOnPage) return <TablePanel testID={testID}>{children}</TablePanel>;
  return (
    <Card
      tone="paper"
      padding="none"
      className="px-4.5 pb-3 pt-4 md:rounded-3xl md:px-4"
      testID={testID}
    >
      {children}
    </Card>
  );
}

/**
 * The same card while its rows load; in the team's new look its rows alone, on the page.
 *
 *   <TableLoading testID="hotels-loading" />
 */
export function TableLoading({ testID }: { readonly testID?: string | undefined }) {
  const isOnPage = use(TeamLookContext) !== null;
  const rows = (
    <Stack gap={4} testID={isOnPage ? testID : undefined}>
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </Stack>
  );
  if (isOnPage) return rows;
  return (
    <Card tone="paper" padding="lg" className="md:rounded-3xl" testID={testID}>
      {rows}
    </Card>
  );
}
