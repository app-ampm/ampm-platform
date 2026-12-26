import type { ReactNode } from "react";

import { useHouseholdOptions, useIdentityAccess } from "@ampm/api-client";
import type { Household } from "@ampm/core";
import { Button, Columns, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { HouseholdCallsPanel } from "@/features/guest-calls/household-calls-panel";
import { HouseholdSendingPanel } from "@/features/guest-links/household-sending-panel";
import { HouseholdIdentityPanel } from "@/features/identity/household-identity-panel";
import { HouseholdRoomsPanel } from "@/features/rooming/household-rooms-panel";
import { HouseholdTravelPanel } from "@/features/travel/household-travel-panel";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";

import { guestsHref, householdEditHref, householdSubtitle } from "./guests.format";
import { HouseholdContactPanel } from "./household-contact-panel";
import { HouseholdFrame, type HouseholdRef } from "./household-frame";
import { HouseholdNeedsPanel } from "./household-needs-panel";
import { HouseholdNotesPanel } from "./household-notes-panel";
import { HouseholdPeople } from "./household-people";
import { HouseholdRepliesPanel } from "./household-replies-panel";
import { useGuestPermissions } from "./use-guest-permissions";

interface PageProps {
  readonly household: Household;
}

function HouseholdHeader({ household }: PageProps) {
  const back = useBackTo(guestsHref(household.projectId));
  const link = usePageLink();
  const { canEdit } = useGuestPermissions();
  return (
    <ScreenHeader
      title={household.name}
      subtitle={householdSubtitle(household)}
      onBack={back}
      backLabel="Back to the guests"
      actions={
        canEdit ? (
          <Button
            variant="secondary"
            size="sm"
            icon="edit"
            {...link(householdEditHref(household.projectId, household.id))}
            testID="household-edit-link"
          >
            Edit
          </Button>
        ) : undefined
      }
    />
  );
}

/** The page's parts, those its reader may have: what few people read is not even asked for otherwise. */
/** Whom AMPM writes to, where they sleep and how they come; and the parts that few people read. */
function HouseholdSide({ household }: PageProps) {
  const { notes, rooms, travel, canReadReplyLog, calls } = useGuestPermissions();
  const identity = useIdentityAccess(household.projectId);
  return (
    <Stack gap={4.5}>
      <HouseholdContactPanel household={household} />
      <HouseholdSendingPanel household={household} />
      {rooms.canRead ? (
        <HouseholdRoomsPanel household={household} canWrite={rooms.canWrite} />
      ) : null}
      {travel.canRead ? (
        <HouseholdTravelPanel household={household} canWrite={travel.canWrite} />
      ) : null}
      {canReadReplyLog ? <HouseholdRepliesPanel household={household} /> : null}
      {calls.canRead ? <HouseholdCallsPanel household={household} /> : null}
      {identity.canOpen ? <HouseholdIdentityPanel household={household} /> : null}
      {notes.canRead ? (
        <HouseholdNotesPanel household={household} canWrite={notes.canWrite} />
      ) : null}
    </Stack>
  );
}

function HouseholdParts({ household }: PageProps) {
  const { canEdit, needs } = useGuestPermissions();
  const options = useHouseholdOptions(household.projectId, { enabled: canEdit });
  return (
    <Columns ratios={[1.75, 1]} at="xl" gap={4.5} align="start">
      <Stack key="people" gap={4.5}>
        <HouseholdPeople household={household} functions={options.data?.functions ?? []} />
        {needs.canRead ? (
          <HouseholdNeedsPanel household={household} canWrite={needs.canWrite} />
        ) : null}
      </Stack>
      <HouseholdSide key="side" household={household} />
    </Columns>
  );
}

export interface HouseholdScreenProps extends HouseholdRef {
  readonly tabBar?: ReactNode;
}

/**
 * TW-51, one household of a wedding (Admin-Household, D-357, D-359): who is invited, to what and what they answered,
 * whom AMPM writes to; and, each for the few who may read it, its replies, what its people need, what proves who they are and what the team
 * notes.
 *
 *   <HouseholdScreen projectId={projectId} householdId={householdId} tabBar={<AppTabBar />} />
 */
export function HouseholdScreen({ projectId, householdId, tabBar }: HouseholdScreenProps) {
  return (
    <HouseholdFrame
      projectId={projectId}
      householdId={householdId}
      title="Household"
      home={guestsHref(projectId)}
      backLabel="Back to the guests"
      tabBar={tabBar}
    >
      {(household) => (
        <Screen width="wide" tabBar={tabBar} header={<HouseholdHeader household={household} />}>
          <HouseholdParts household={household} />
        </Screen>
      )}
    </HouseholdFrame>
  );
}
