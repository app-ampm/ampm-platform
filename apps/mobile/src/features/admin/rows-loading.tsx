import { use } from "react";

import { Card, Skeleton, Stack } from "@ampm/ui";

import { TeamLookContext } from "@/navigation/team-look";

/**
 * A list still loading, in the shape it will take: three rows, on the paper card or, in the team's new look, the page.
 *
 *   if (users.isPending) return <RowsLoading testID="staff-users-loading" />;
 */
export function RowsLoading({ testID }: { readonly testID: string }) {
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
    <Card tone="paper" padding="lg" testID={testID}>
      {rows}
    </Card>
  );
}
