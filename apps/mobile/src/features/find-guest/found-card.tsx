import { useHousehold, useHouseholdNeeds, useHouseholdRooms } from "@ampm/api-client";
import type { Household } from "@ampm/core";
import { Button, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PartGate } from "@/components/part-gate";
import { RingButton } from "@/features/guest-calls/ring-button";
import { householdHref } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { usePageLink } from "@/navigation/use-page-link";

import { homeStanding, needsOf, whomToRing } from "./find-guest.format";
import { FoundRooms, FoundTravel } from "./found-parts";
import { FoundPerson } from "./found-person";

interface HomeProps {
  readonly household: Household;
  /** Say that they are here. */
  readonly canMark: boolean;
}

function Home({ household, canMark }: HomeProps) {
  const link = usePageLink();
  const { needs, rooms, travel } = useGuestPermissions();
  const { id, projectId, guests } = household;
  const told = useHouseholdNeeds(projectId, id, { enabled: needs.canRead }).data;
  const stay = useHouseholdRooms(projectId, id, { enabled: rooms.canRead });
  const ring = whomToRing(guests);
  return (
    <Panel
      title={household.name}
      trailing={ring ? <RingButton {...ring} isSign testID="found-ring" /> : undefined}
      testID="found-card"
    >
      <Text tone="muted">{homeStanding(household, stay.data)}</Text>
      <Stack gap={0} role="list">
        {guests.map((guest) => (
          <FoundPerson key={guest.id} guest={guest} needs={needsOf(guest, told?.guests)} />
        ))}
      </Stack>
      {rooms.canRead ? <FoundRooms rooms={stay} /> : null}
      {travel.canRead ? <FoundTravel household={household} canMark={canMark} /> : null}
      <Button
        variant="link"
        size="sm"
        className="self-start"
        {...link(householdHref(projectId, id))}
        testID="found-open"
      >
        Open the household
      </Button>
    </Panel>
  );
}

export interface FoundCardProps {
  readonly projectId: string;
  readonly householdId: string;
  /** What it was found as, while it is read. */
  readonly name: string;
  readonly canMark: boolean;
}

/**
 * A household somebody looked for (board Team-FindGuest, D-391): who is in it, what each eats and needs, where they sleep, how
 * they come, whom to ring, and one press to say that they are here. Each part for whoever may read it.
 *
 *   <FoundCard {...{ projectId, householdId, canMark }} name="Kapoor family" />
 */
export function FoundCard({ projectId, householdId, name, canMark }: FoundCardProps) {
  const household = useHousehold(projectId, householdId);
  return (
    <PartGate title={name} query={household} testID="found-card">
      {(read) => <Home household={read} canMark={canMark} />}
    </PartGate>
  );
}
