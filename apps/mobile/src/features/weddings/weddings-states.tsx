import type { ReactNode } from "react";

import type { CursorListResult } from "@ampm/api-client";
import type { WeddingProjectSummary } from "@ampm/core";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { TableLoading } from "@/features/hotels-admin/table-card";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { useWeddingPermissions } from "./use-wedding-permissions";
import { WEDDINGS_OFF } from "./weddings.format";
import { weddingsViewOption, type WeddingsView } from "./weddings-views";

export interface WeddingsStatesProps {
  readonly weddings: CursorListResult<WeddingProjectSummary>;
  /** What stands in place of the list when it holds nothing. */
  readonly empty: ReactNode;
  readonly children: ReactNode;
}

/** The weddings once they are here: until then loading, switched off, an error, or why there are none. */
export function WeddingsStates({ weddings, empty, children }: WeddingsStatesProps) {
  const goToSignIn = useGoToSignIn();
  const { isOff } = useWeddingPermissions();
  if (isOff) return <EmptyState {...WEDDINGS_OFF} testID="weddings-off" />;
  if (weddings.isPending) return <TableLoading testID="weddings-loading" />;
  if (weddings.isError) {
    return (
      <QueryErrorState
        error={weddings.error}
        onRetry={weddings.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to view the weddings" }}
      />
    );
  }
  return weddings.items.length === 0 ? empty : children;
}

export interface WeddingsEmptyProps {
  readonly view: WeddingsView;
  readonly isSearching: boolean;
  /** Whether the person has no wedding in any view. */
  readonly isFirst: boolean;
}

/** Nothing to list: no match, nothing in this view, or no wedding yet, with the way to the first. */
export function WeddingsEmpty({ view, isSearching, isFirst }: WeddingsEmptyProps) {
  const link = usePageLink();
  const { reachesAll, canCreate } = useWeddingPermissions();
  if (isSearching) {
    return (
      <EmptyState
        reason="noMatch"
        title="No weddings match"
        description="Try part of a name, the place, or the code."
        testID="weddings-none-match"
      />
    );
  }
  if (!isFirst) return <EmptyState {...weddingsViewOption(view).none} testID="weddings-none" />;
  return (
    <EmptyState
      icon="heart"
      title="No weddings yet"
      description={
        reachesAll || canCreate
          ? "Make the first once a client asks AMPM to plan theirs."
          : "One shows here once you are added to it."
      }
      action={
        canCreate
          ? { label: "Start a wedding", variant: "primary", ...link("/weddings/new") }
          : undefined
      }
      testID="weddings-none-yet"
    />
  );
}
