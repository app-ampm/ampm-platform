import type { ReactNode } from "react";

import { useHotelIntakeRetentionCandidates } from "@ampm/api-client";
import { formatMoment } from "@ampm/core";
import {
  Callout,
  EmptyState,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { AdminSectionNav } from "../admin/admin-section-nav";
import { RetentionGroupCard } from "./retention-group";
import { retentionGroups } from "./retention.format";

function RetentionLoading() {
  return (
    <Stack gap={3} testID="retention-loading">
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-32 w-full" />
    </Stack>
  );
}

function RetentionBody() {
  const goToSignIn = useGoToSignIn();
  const candidates = useHotelIntakeRetentionCandidates();
  if (candidates.isPending) return <RetentionLoading />;
  if (candidates.isError) {
    return (
      <QueryErrorState
        error={candidates.error}
        onRetry={() => void candidates.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to review clean-ups",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  const groups = retentionGroups(candidates.data.candidates);
  if (groups.length === 0) {
    return (
      <EmptyState
        icon="check-circle"
        title="Nothing is due"
        description={`No clean-up's period has run, as of ${formatMoment(candidates.data.asOf)}. Requests appear here once it has.`}
      />
    );
  }
  return (
    <Stack gap={4}>
      {groups.map((group) => (
        <RetentionGroupCard key={group.category} group={group} />
      ))}
    </Stack>
  );
}

export interface RetentionScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * The hotel form's retention clean-ups for the Super Admin (Slice 14d, D-201; plan decision 20): the
 * requests each approved period has run out on, by category, with what approving would clear. Nothing
 * is deleted until approved here; the server checks each request again and audits what it did.
 *
 *   <RetentionScreen tabBar={<AppTabBar />} />
 */
export function RetentionScreen({ tabBar }: RetentionScreenProps) {
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          eyebrow="Admin console"
          title="Retention clean-ups"
          actions={<AdminSectionNav current="hotel-retention" />}
        />
      }
    >
      <Stack gap={4}>
        <Callout kind="info" title="Nothing is deleted on its own">
          Each clean-up waits here for your approval. A lawyer confirms the legal minimums for logs
          before the first one.
        </Callout>
        <RetentionBody />
      </Stack>
    </Screen>
  );
}
