import type { ReactNode } from "react";

import { useHousehold, useHouseholdNeeds, useHouseholdRooms } from "@ampm/api-client";
import type { FunctionCheckIns, Guest, Household } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PartGate } from "@/components/part-gate";
import { RingButton } from "@/components/ring-button";
import { RowList } from "@/components/row-list";
import type { DoorGuest } from "@/features/check-ins/check-ins.format";
import { HomeDoor } from "@/features/check-ins/home-door";
import { householdHref } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { usePageLink } from "@/navigation/use-page-link";

import { homeStanding, whomToRing } from "./find-guest.format";
import { FoundNeeds, FoundRooms, FoundTravel } from "./found-parts";
import { FoundPerson } from "./found-person";

/** What may be done with a household that is found. */
interface FoundMay {
  /** Say that they are here. */
  readonly canMark: boolean;
  /** The function whose guests come now; none on any other day. */
  readonly door?: FunctionCheckIns | undefined;
  /** Let them in at it. */
  readonly canCheckIn: boolean;
}

interface HomeProps extends FoundMay {
  readonly household: Household;
}

const atDoor = (guest: Guest): DoorGuest => ({ ...guest, replies: guest.invitedTo ?? [] });

/** Who of them there is, each with the button that lets them in while a function's guests come. */
function People({ household, door, canCheckIn }: Omit<HomeProps, "canMark">) {
  const { projectId, guests } = household;
  const list = (buttonOf?: (guest: DoorGuest) => ReactNode) => (
    <RowList>
      {guests.map((guest) => (
        <FoundPerson key={guest.id} guest={guest} door={buttonOf?.(atDoor(guest))} />
      ))}
    </RowList>
  );
  if (!door) return list();
  return (
    <HomeDoor
      {...{ projectId, home: household, guests: guests.map(atDoor) }}
      entry={door}
      canMark={canCheckIn}
      isMain
    >
      {list}
    </HomeDoor>
  );
}

function Home({ household, ...may }: HomeProps) {
  const link = usePageLink();
  const { rooms, travel, needs } = useGuestPermissions();
  const { id, projectId, guests } = household;
  const told = useHouseholdNeeds(projectId, id, { enabled: needs.canRead }).data;
  const stay = useHouseholdRooms(projectId, id, { enabled: rooms.canRead });
  const ring = whomToRing(guests);
  return (
    <Panel
      tone="ivory"
      title={household.name}
      trailing={ring ? <RingButton {...ring} isSign testID="found-ring" /> : undefined}
      testID="found-card"
    >
      <Text className="text-md">{homeStanding(household, stay.data)}</Text>
      <People household={household} door={may.door} canCheckIn={may.canCheckIn} />
      {needs.canRead ? <FoundNeeds guests={guests} told={told?.guests} /> : null}
      {rooms.canRead ? <FoundRooms projectId={projectId} rooms={stay} /> : null}
      {travel.canRead ? (
        <FoundTravel
          household={household}
          canMark={may.canMark}
          isQuiet={may.canCheckIn && may.door !== undefined}
        />
      ) : null}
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

export interface FoundCardProps extends FoundMay {
  readonly projectId: string;
  readonly householdId: string;
  /** What it was found as, while it is read. */
  readonly name: string;
}

/**
 * A household somebody looked for (ACheckIn's ivory card, D-391): who is in it, what each eats and needs, where they sleep, how
 * they come, whom to ring, and one press to say that they are here, or in at the function that is on (D-422). Each part for
 * whoever may read it.
 *
 *   <FoundCard {...{ projectId, householdId, canMark, door, canCheckIn }} name="Kapoor family" />
 */
export function FoundCard({ projectId, householdId, name, ...may }: FoundCardProps) {
  const household = useHousehold(projectId, householdId);
  return (
    <PartGate title={name} query={household} testID="found-card">
      {(read) => <Home household={read} {...may} />}
    </PartGate>
  );
}
