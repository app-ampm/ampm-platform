import { Card, Skeleton, Stack } from "@ampm/ui";

/**
 * A list still loading, in the shape it will take: three rows on the paper card.
 *
 *   if (users.isPending) return <RowsLoading testID="staff-users-loading" />;
 */
export function RowsLoading({ testID }: { readonly testID: string }) {
  return (
    <Card tone="paper" padding="lg" testID={testID}>
      <Stack gap={4}>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </Stack>
    </Card>
  );
}
