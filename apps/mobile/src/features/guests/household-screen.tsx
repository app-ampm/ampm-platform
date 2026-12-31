import type { ReactNode } from "react";

import { useHouseholdOptions, useIdentityAccess } from "@ampm/api-client";
import type { Household } from "@ampm/core";
import { Button, Row, Screen, ScreenHeader, Section, Stack } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";
import { PageColumns } from "@/components/page-columns";
import { HouseholdCallsPanel } from "@/features/guest-calls/household-calls-panel";
import { HouseholdSendingPanel } from "@/features/guest-links/household-sending-panel";
import { HouseholdIdentityPanel } from "@/features/identity/household-identity-panel";
import { HouseholdRoomsPart } from "@/features/rooming/household-rooms-part";
import { HouseholdTravelPart } from "@/features/travel/household-travel-part";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";

import {
  guestName,
  guestsHref,
  householdEditHref,
  householdSubtitle,
  mainContact,
} from "./guests.format";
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
  const main = mainContact(household);
  return (
    <ScreenHeader
      title={household.name}
      subtitle={householdSubtitle(household)}
      onBack={back}
      backLabel="Back to the guests"
      actions={
        <Row gap={2.5} wrap>
          {main ? (
            <ContactButtons
              name={guestName(main)}
              phone={main.phone}
              email={main.email}
              size="sm"
              testID="household-contact"
            />
          ) : null}
          {canEdit ? (
            <Button
              variant="secondary"
              size="sm"
              icon="edit"
              {...link(householdEditHref(household.projectId, household.id))}
              testID="household-edit-link"
            >
              Edit
            </Button>
          ) : null}
        </Row>
      }
    />
  );
}

/** How they come and where they sleep, for whoever may read either. */
function TravelAndRooms({ household }: PageProps) {
  const { rooms, travel } = useGuestPermissions();
  if (!rooms.canRead && !travel.canRead) return null;
  return (
    <Section title="Travel and rooms">
      <Stack gap={6}>
        {travel.canRead ? (
          <HouseholdTravelPart household={household} canWrite={travel.canWrite} />
        ) : null}
        {rooms.canRead ? (
          <HouseholdRoomsPart household={household} canWrite={rooms.canWrite} />
        ) : null}
      </Stack>
    </Section>
  );
}

/** Who comes to what, how they come and where they sleep, then what they told AMPM and when they were called. */
function HouseholdMain({ household }: PageProps) {
  const { canEdit, canReadReplyLog, calls } = useGuestPermissions();
  const options = useHouseholdOptions(household.projectId, { enabled: canEdit });
  return (
    <>
      <HouseholdPeople household={household} functions={options.data?.functions ?? []} />
      <TravelAndRooms household={household} />
      {canReadReplyLog ? <HouseholdRepliesPanel household={household} /> : null}
      {calls.canRead ? <HouseholdCallsPanel household={household} /> : null}
    </>
  );
}

/** What few people read, first; then how to reach them. What its reader may not have is not even asked for. */
function HouseholdSide({ household }: PageProps) {
  const { needs, notes } = useGuestPermissions();
  const identity = useIdentityAccess(household.projectId);
  return (
    <>
      {needs.canRead ? (
        <HouseholdNeedsPanel household={household} canWrite={needs.canWrite} />
      ) : null}
      {identity.canOpen ? <HouseholdIdentityPanel household={household} /> : null}
      <HouseholdContactPanel household={household} />
      <HouseholdSendingPanel household={household} />
      {notes.canRead ? (
        <HouseholdNotesPanel household={household} canWrite={notes.canWrite} />
      ) : null}
    </>
  );
}

export interface HouseholdScreenProps extends HouseholdRef {
  readonly tabBar?: ReactNode;
}

/**
 * TW-51, one household of a wedding (AHouseTeam, D-357, D-359): who comes to what, how they travel and where they sleep,
 * and how to reach them; and, each for the few who may read it, its replies, what its people need, what proves who they
 * are and what the team notes.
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
          <PageColumns
            look="close"
            ratio={2}
            at="xl"
            main={<HouseholdMain household={household} />}
            side={<HouseholdSide household={household} />}
          />
        </Screen>
      )}
    </HouseholdFrame>
  );
}
