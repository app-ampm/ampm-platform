import type { ReactNode } from "react";

import { useHotelIntakeRetentionCandidates, useRetentionProposals } from "@ampm/api-client";
import type { HotelIntakeRetentionCandidates, RetentionProposals } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, Stack, Text } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { PageColumns } from "@/components/page-columns";
import { RowsLoading } from "@/features/admin/rows-loading";
import { SettingsHeader } from "@/features/admin/settings-header";
import { RetentionGroupPart } from "@/features/hotel-intake-admin/retention-group";
import { retentionGroups } from "@/features/hotel-intake-admin/retention.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { ProposalGroup } from "./proposal-group";
import { proposalGroups } from "./proposals.format";

interface CleanUpsProps {
  readonly proposals: RetentionProposals;
  readonly forms: HotelIntakeRetentionCandidates;
}

/** What waits, by kind: guests and leads first, then what is left of hotels' forms. */
function CleanUps({ proposals: { items, periods, isMore }, forms }: CleanUpsProps) {
  const kept = proposalGroups(items);
  const formGroups = retentionGroups(forms.candidates);
  if (kept.length + formGroups.length === 0) {
    return (
      <EmptyState
        icon="check-circle"
        title="Nothing to clear"
        description="Nothing has been kept long enough yet. We look every night, and tell you when something has."
      />
    );
  }
  return (
    <Stack gap={12}>
      {kept.map((group) => (
        <ProposalGroup key={group.kind} group={group} periods={periods} />
      ))}
      {isMore ? (
        <Text tone="muted">There are more. They come up here once you have answered these.</Text>
      ) : null}
      {formGroups.map((group) => (
        <RetentionGroupPart key={group.category} group={group} />
      ))}
    </Stack>
  );
}

function CleanUpsBody() {
  const goToSignIn = useGoToSignIn();
  const proposals = useRetentionProposals();
  const forms = useHotelIntakeRetentionCandidates();
  if (proposals.isPending || forms.isPending) return <RowsLoading testID="retention-loading" />;
  const failed = [proposals, forms].filter(({ isError }) => isError);
  if (!proposals.data || !forms.data) {
    return (
      <QueryErrorState
        error={failed[0]?.error}
        onRetry={() => failed.forEach((query) => void query.refetch())}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see the clean-ups",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  return <CleanUps proposals={proposals.data} forms={forms.data} />;
}

export interface CleanUpsScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * The clean-ups, for a Super Admin (AC-15.8, AC-27.3, D-395; the hotel form's since D-201): what AMPM kept as long as it
 * said it would, by kind, with what would go. Nothing is deleted until someone says so here; the server looks at each
 * again and keeps what it did in the history. What waits stands on the page, each kind under its name; what is true of
 * all of it is beside it, and first on a narrower page, since it is read before anything is answered.
 *
 *   <CleanUpsScreen tabBar={<AppTabBar />} />
 */
export function CleanUpsScreen({ tabBar }: CleanUpsScreenProps) {
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Clean-ups"
          subtitle="Details we have kept as long as we said, for you to decide"
        />
      }
    >
      <PageColumns
        look="close"
        at="xl"
        ratio={1.7}
        isSideFirst
        main={<CleanUpsBody />}
        side={
          <NotePanel
            icon="shield-check"
            title="Nothing goes on its own"
            text="Each one waits here for your yes. Before the first, a lawyer confirms how long the law asks us to keep records."
          />
        }
      />
    </Screen>
  );
}
