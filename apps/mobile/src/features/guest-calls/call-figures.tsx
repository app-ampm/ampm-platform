import { useGuestCallFigures } from "@ampm/api-client";
import { Card, Grid, SectionError, Skeleton, Stat } from "@ampm/ui";

import { callFigures } from "./guest-calls.format";

const COLUMNS = { base: 1, sm: 2, xl: 4 } as const;

/**
 * How a wedding's homes answer, in four numbers (Admin-Calls): links opened, messages that failed, and who replied how.
 *
 *   <CallFigures projectId={projectId} />
 */
export function CallFigures({ projectId }: { readonly projectId: string }) {
  const { data, isError, error, refetch } = useGuestCallFigures(projectId);
  if (!data) {
    return isError ? (
      <SectionError title="How they answer" error={error} onRetry={() => void refetch()} />
    ) : (
      <Skeleton className="h-32 w-full rounded-3xl" testID="call-figures-loading" />
    );
  }
  return (
    <Grid columns={COLUMNS} testID="call-figures">
      {callFigures(data).map(({ key, ...figure }) => (
        <Card key={key} tone="night">
          <Stat {...figure} testID={`figure-${key}`} />
        </Card>
      ))}
    </Grid>
  );
}
