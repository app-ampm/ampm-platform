import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import type { useHotelEnquiries } from "@ampm/api-client";
import { Card, EmptyState, QueryErrorState, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

export interface RequestsStatesProps {
  readonly enquiries: ReturnType<typeof useHotelEnquiries>;
  /**
   * Inside the desktop list panel: the states are drawn flat on it. On a phone they stand on the page
   * as cards of their own.
   */
  readonly inPanel?: boolean | undefined;
  /** The enquiries, once there are some. */
  readonly children: ReactNode;
}

/**
 * The enquiry list's loading, error and empty states, the same on a phone's page and in the desktop
 * list panel; the list itself once it has enquiries.
 */
export function RequestsStates({ enquiries, inPanel = false, children }: RequestsStatesProps) {
  const router = useRouter();
  const goToSignIn = useGoToSignIn();
  const tone = inPanel ? "flat" : "night";
  if (enquiries.isPending) return <ListLoading inPanel={inPanel} />;
  if (enquiries.isError)
    return (
      <QueryErrorState
        error={enquiries.error}
        onRetry={() => void enquiries.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to view your requests" }}
        tone={tone}
      />
    );
  if (enquiries.items.length === 0)
    return <NoRequests onBrowse={() => router.push("/hotels")} tone={tone} />;
  return children;
}

interface NoRequestsProps {
  readonly onBrowse: () => void;
  readonly tone: "flat" | "night";
}

/** No request yet: how one starts, and the way to the hotels as the screen's gold action. */
function NoRequests({ onBrowse, tone }: NoRequestsProps) {
  return (
    <EmptyState
      icon="inbox"
      title="No hotel requests yet"
      description="Open a hotel and tap “Request hotel assistance” to start one."
      action={{ label: "Browse hotels", onPress: onBrowse, variant: "primary" }}
      tone={tone}
    />
  );
}

/** Rows the size of enquiry rows: on a card of their own on a phone, straight on the desktop panel. */
function ListLoading({ inPanel }: { readonly inPanel: boolean }) {
  const rows = (
    <Stack gap={2} testID={inPanel ? "requests-loading" : undefined}>
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </Stack>
  );
  if (inPanel) return rows;
  return (
    <Card padding="sm" testID="requests-loading">
      {rows}
    </Card>
  );
}
