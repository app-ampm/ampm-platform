import type { ReactNode } from "react";

import { Card, Skeleton, Stack } from "@ampm/ui";

export interface TableCardProps {
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * The paper card a hotel table lies on (Admin-Hotels, Admin-Checks, Admin-Forms, Admin-Files): the page's
 * list, with the table's own cells reaching its edge.
 *
 *   <TableCard testID="hotels-table"><DataTable … /></TableCard>
 */
export function TableCard({ children, testID }: TableCardProps) {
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
 * The same card while its rows load.
 *
 *   <TableLoading testID="hotels-loading" />
 */
export function TableLoading({ testID }: { readonly testID?: string | undefined }) {
  return (
    <Card tone="paper" padding="lg" className="md:rounded-3xl" testID={testID}>
      <Stack gap={4}>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </Stack>
    </Card>
  );
}
