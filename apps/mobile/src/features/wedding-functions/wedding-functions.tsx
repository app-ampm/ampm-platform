import { useState } from "react";

import { useGuestHeadcount, useMe, useWeddingFunctions } from "@ampm/api-client";
import type { WeddingFunction, WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState, Grid, SectionError, Skeleton } from "@ampm/ui";

import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { WeddingHead } from "@/features/weddings/wedding-head";

import { FunctionSheet } from "./function-sheet";
import { FunctionTile } from "./function-tile";
import { useFunctionChecks } from "./use-function-checks";
import { useFunctionPermissions } from "./use-function-permissions";

/** Two beside each other from a tablet up (AFuncsTeam). */
const TWO = { base: 1, md: 2, lg: 2 } as const;
const ADD = "Add a function";

export interface WeddingFunctionsProps {
  readonly wedding: WeddingProjectStaffView;
}

interface FunctionsListProps extends WeddingFunctionsProps {
  readonly functions: readonly WeddingFunction[];
}

function FunctionsLoading() {
  return (
    <Grid columns={TWO} gap={5} testID="functions-loading">
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-48 w-full" />
    </Grid>
  );
}

/** How many come to each, by its id, as they answered so far; nothing for whoever does not read the answers. */
function useComing(projectId: string): ReadonlyMap<string, number> {
  const { replies } = useGuestPermissions();
  const { data } = useGuestHeadcount(projectId, { enabled: replies.canRead });
  const asked = data?.functions.filter(({ invited }) => invited > 0) ?? [];
  return new Map(asked.map(({ id, coming }) => [id, coming]));
}

/** The functions in the order of their days, each saying which. */
function FunctionsList({ wedding, functions }: FunctionsListProps) {
  const checks = useFunctionChecks(wedding);
  const coming = useComing(wedding.id);
  return (
    <Grid columns={TWO} gap={5} testID="wedding-functions">
      {functions.map((fn) => (
        <FunctionTile
          key={fn.id}
          projectId={wedding.id}
          fn={fn}
          checks={checks.get(fn.id)}
          inFull={{ wedding, coming: coming.get(fn.id) }}
        />
      ))}
    </Grid>
  );
}

interface FunctionsBodyProps extends WeddingFunctionsProps {
  readonly query: ReturnType<typeof useWeddingFunctions>;
  /** Opens the form for one more; left out for a reader who may not add one. */
  readonly onAdd: (() => void) | undefined;
}

/** What stands on the page: the list, what to do while it is empty, or that it did not load. */
function FunctionsBody({ wedding, query, onAdd }: FunctionsBodyProps) {
  if (query.isError) {
    return (
      <SectionError title="Functions" error={query.error} onRetry={() => void query.refetch()} />
    );
  }
  if (query.isPending) return <FunctionsLoading />;
  const { items } = query.data;
  if (items.length > 0) return <FunctionsList wedding={wedding} functions={items} />;
  return (
    <EmptyState
      title="No functions yet"
      description={
        onAdd
          ? "Add the Mehendi, the Sangeet and the rest, each with its day. Times and venues can wait."
          : "The days of this wedding will be here once they are planned."
      }
      action={onAdd ? { label: ADD, onPress: onAdd, variant: "primary" } : undefined}
      testID="functions-none"
    />
  );
}

function FunctionsPage({ wedding }: WeddingFunctionsProps) {
  const { canAdd } = useFunctionPermissions(wedding);
  const functions = useWeddingFunctions(wedding.id);
  const [isAdding, setIsAdding] = useState(false);
  const onAdd = canAdd ? () => setIsAdding(true) : undefined;
  // While there is none, the empty page asks for the first.
  const hasSome = (functions.data?.items.length ?? 0) > 0;
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="functions"
        actions={
          onAdd && hasSome ? (
            <Button onPress={onAdd} testID="function-add">
              {ADD}
            </Button>
          ) : undefined
        }
      />
      <FunctionsBody wedding={wedding} query={functions} onAdd={onAdd} />
      {canAdd ? (
        <FunctionSheet
          wedding={wedding}
          fn={null}
          open={isAdding}
          onClose={() => setIsAdding(false)}
        />
      ) : null}
    </>
  );
}

/**
 * The functions of a wedding (TW-34, D-314, AFuncsTeam): a panel each, by day, with when and where it is, how ready it
 * is and how many come, opening its page; and the form that adds one more.
 *
 *   <WeddingFunctions wedding={wedding} />
 */
export function WeddingFunctions({ wedding }: WeddingFunctionsProps) {
  const { canOpen } = useFunctionPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (canOpen) return <FunctionsPage wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="functions" />
      {isKnown ? (
        <EmptyState icon="lock" title="Functions aren’t part of your role" />
      ) : (
        <FunctionsLoading />
      )}
    </>
  );
}
