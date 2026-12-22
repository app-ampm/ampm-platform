import { useClientFunctions } from "@ampm/api-client";
import { EmptyState, Skeleton, Stack } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { OwnWeddingError } from "./own-wedding-error";
import { ProgrammeCard } from "./programme-card";
import { TeamStrip } from "./team-strip";

function ProgrammeLoading() {
  return (
    <Stack
      gap={3}
      testID="programme-loading"
      accessible
      accessibilityLabel="Loading your programme"
    >
      {["first", "second", "third"].map((key) => (
        <Skeleton key={key} className="h-32 w-full rounded-xl md:rounded-3xl" />
      ))}
    </Stack>
  );
}

/**
 * The family's programme (CP-22, App-Programme and Portal-Wedding, D-316): each function in its own colour,
 * day by day, opening its page. One AMPM has called off keeps its place, struck through with the date.
 *
 *   <Programme projectId={wedding.id} />
 */
export function Programme({ projectId }: { readonly projectId: string }) {
  const { isWide } = useWindowClass();
  const functions = useClientFunctions(projectId);
  if (functions.isPending) return <ProgrammeLoading />;
  if (functions.isError)
    return <OwnWeddingError error={functions.error} onRetry={() => void functions.refetch()} />;
  const { items } = functions.data;
  return (
    <>
      {items.length === 0 ? (
        <EmptyState
          title="Your functions show here once their days are set"
          description="Each has its own page, with the timings, the venue and what to wear."
          testID="programme-empty"
        />
      ) : (
        <Stack gap={3} className="md:gap-3.5" testID="programme">
          {items.map((fn) => (
            <ProgrammeCard key={fn.id} projectId={projectId} fn={fn} />
          ))}
        </Stack>
      )}
      {isWide ? <TeamStrip projectId={projectId} /> : null}
    </>
  );
}
