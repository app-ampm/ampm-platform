import type { ReactNode } from "react";

import type { CursorListResult } from "@ampm/api-client";
import type { LeadView } from "@ampm/core";
import { EmptyState, QueryErrorState, Row, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

/** Why there may be nothing to show: none at New or at the stage, only closed ones, no call due, none matching, or none at all. */
export type EmptyReason =
  "none_new" | "none_stage" | "all_closed" | "none_due" | "no_match" | "none";

/** Skeletons in the shape the leads will take: columns sharing the board, or rows. */
export function LeadsLoading({ isBoard }: { readonly isBoard: boolean }) {
  if (isBoard) {
    return (
      <Row gap={3} align="start" className="overflow-hidden" testID="leads-loading">
        <Skeleton className="h-112 min-w-36 flex-1 rounded-md" />
        <Skeleton className="h-112 min-w-36 flex-1 rounded-md" />
        <Skeleton className="h-112 min-w-36 flex-1 rounded-md" />
        <Skeleton className="h-112 min-w-36 flex-1 rounded-md" />
      </Row>
    );
  }
  return (
    <Stack gap={3.5} testID="leads-loading">
      <Skeleton className="h-14 w-full rounded-md" />
      <Skeleton className="h-20 w-full rounded-md" />
      <Skeleton className="h-20 w-full rounded-md" />
    </Stack>
  );
}

const EMPTY: Record<EmptyReason, { title: string; description: string; testID: string }> = {
  none_new: {
    title: "No new leads",
    description: "Every lead has been picked up. Choose Everyone to see them all.",
    testID: "leads-none-new",
  },
  none_stage: {
    title: "Nobody is at this stage",
    description: "Choose another stage to see the rest.",
    testID: "leads-none-stage",
  },
  all_closed: {
    title: "Every lead is closed",
    description: "Choose the stage Closed to see them.",
    testID: "leads-all-closed",
  },
  none_due: {
    title: "No call is due",
    description: "A lead shows here on the day its next call is planned for.",
    testID: "leads-none-due",
  },
  no_match: {
    title: "No leads match",
    description: "Change the search or the filters to see more.",
    testID: "leads-none-match",
  },
  none: {
    title: "No enquiries yet",
    description: "New enquiries from the website land here.",
    testID: "leads-none",
  },
};

export interface LeadsStatesProps {
  readonly leads: CursorListResult<LeadView>;
  /** Whether the skeletons are a board's columns. */
  readonly isBoard: boolean;
  /** Whether there is nobody to show once the leads are in, and why. */
  readonly isEmpty: boolean;
  readonly emptyReason: EmptyReason;
  /** The leads, once they are in. */
  readonly children: ReactNode;
}

/** The leads once they are in; until then skeletons, or the error, or the reason there is nobody. */
export function LeadsStates({ leads, isBoard, isEmpty, emptyReason, children }: LeadsStatesProps) {
  const goToSignIn = useGoToSignIn();
  if (leads.isPending) return <LeadsLoading isBoard={isBoard} />;
  if (leads.isError) {
    return (
      <QueryErrorState
        error={leads.error}
        onRetry={leads.refetch}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view leads",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  return isEmpty ? <EmptyState {...EMPTY[emptyReason]} /> : children;
}
