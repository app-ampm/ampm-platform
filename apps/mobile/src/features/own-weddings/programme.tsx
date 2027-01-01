import { useClientDesigns, useClientFunctions } from "@ampm/api-client";
import { Grid, Skeleton, Stack } from "@ampm/ui";

import { NothingShared } from "./nothing-shared";
import { OwnWeddingError } from "./own-wedding-error";
import { ProgrammeCard } from "./programme-card";

// Each card holds a photograph beside its words: three abreast on a tablet broke the functions' names.
const COLUMNS = { base: 1, md: 1, lg: 2 } as const;

function ProgrammeLoading() {
  return (
    <Stack
      testID="programme-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your functions"
    >
      <Grid columns={COLUMNS} gap={5.5}>
        {["first", "second", "third", "fourth"].map((key) => (
          <Skeleton key={key} className="h-72 w-full rounded-md" />
        ))}
      </Grid>
    </Stack>
  );
}

/** What waits for their answer on each function: the first design of it, by its name. */
function useToDecide(projectId: string): (functionId: string) => string | undefined {
  const designs = useClientDesigns(projectId).data?.items ?? [];
  const waiting = designs.filter(({ standing }) => standing === "waiting");
  return (functionId) => waiting.find((design) => design.function?.id === functionId)?.title;
}

/**
 * The family's functions (CP-22, AFunctions, D-316), day by day, each opening its page. One AMPM has called off keeps its
 * place, struck through with the date.
 *
 *   <Programme projectId={wedding.id} />
 */
export function Programme({ projectId }: { readonly projectId: string }) {
  const functions = useClientFunctions(projectId);
  const toDecideOn = useToDecide(projectId);
  if (functions.isPending) return <ProgrammeLoading />;
  if (functions.isError)
    return <OwnWeddingError error={functions.error} onRetry={() => void functions.refetch()} />;
  const { items } = functions.data;
  if (items.length === 0) {
    return (
      <NothingShared
        projectId={projectId}
        what="functions"
        title="Your functions show here once their days are set"
        description="Each has its own page, with the timings, the venue and what to wear."
        testID="programme-empty"
      />
    );
  }
  return (
    <Stack testID="programme">
      <Grid columns={COLUMNS} gap={5.5}>
        {items.map((fn) => (
          <ProgrammeCard
            key={fn.id}
            projectId={projectId}
            fn={fn}
            toDecide={fn.status === "cancelled" ? undefined : toDecideOn(fn.id)}
          />
        ))}
      </Grid>
    </Stack>
  );
}
