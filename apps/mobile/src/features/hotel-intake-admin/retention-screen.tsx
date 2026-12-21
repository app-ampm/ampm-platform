import type { ReactNode } from "react";

import { useHotelIntakeRetentionCandidates } from "@ampm/api-client";
import { formatMoment } from "@ampm/core";
import { Callout, EmptyState, QueryErrorState, Screen, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { RowsLoading } from "../admin/rows-loading";
import { SettingsHeader } from "../admin/settings-header";
import { RetentionGroupCard } from "./retention-group";
import { retentionGroups } from "./retention.format";

function RetentionBody() {
  const goToSignIn = useGoToSignIn();
  const candidates = useHotelIntakeRetentionCandidates();
  if (candidates.isPending) return <RowsLoading testID="retention-loading" />;
  if (candidates.isError) {
    return (
      <QueryErrorState
        error={candidates.error}
        onRetry={() => void candidates.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see the clean-ups",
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
        title="Nothing to clear"
        description={`Nothing has been kept long enough yet. We last looked on ${formatMoment(candidates.data.asOf)}.`}
      />
    );
  }
  return (
    <Stack gap={4.5}>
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
 * The hotel form's clean-ups, for a Super Admin (Slice 14d, D-201; plan decision 20): the forms each
 * agreed period has run out on, by kind, with what would go. Nothing is deleted until someone says so
 * here; the server checks each form again and keeps what it did in the history.
 *
 *   <RetentionScreen tabBar={<AppTabBar />} />
 */
export function RetentionScreen({ tabBar }: RetentionScreenProps) {
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Clean-ups"
          subtitle="Old details from hotel forms that can go now, once you say so"
        />
      }
    >
      <Stack gap={4.5}>
        <Callout kind="info" title="Nothing goes on its own">
          Each one waits here for your yes. Before the first, a lawyer confirms how long the law
          asks us to keep records.
        </Callout>
        <RetentionBody />
      </Stack>
    </Screen>
  );
}
