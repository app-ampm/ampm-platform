import { useHouseholdTravel, useWeddingCars, type useHouseholdRooms } from "@ampm/api-client";
import {
  stillTravelling,
  type Guest,
  type GuestNeeds,
  type Household,
  type Journey,
} from "@ampm/core";
import { Button, InternalPanel, SectionError, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { useMarkHere } from "@/features/arrivals/use-mark-here";
import { useCarPermissions } from "@/features/cars/use-car-permissions";
import { guestName, needsWords } from "@/features/guests/guests.format";
import { useMinute } from "@/features/inbox/use-minute";
import { HomeRooms } from "@/features/rooming/home-rooms";
import { noRoomWords } from "@/features/rooming/room-facts";
import { journeyFact } from "@/features/travel/journey-fact";

import { needsOf, toMarkHere } from "./find-guest.format";

/* The parts of a found household that are read by themselves, each for whoever may (D-391). */

/** What stands under it, as its fault is named too. */
const PartName = ({ children }: { readonly children: string }) => (
  <Text variant="subheading" accessibilityRole="header" aria-level={3} className="pt-2">
    {children}
  </Text>
);

export interface FoundNeedsProps {
  readonly guests: readonly Guest[];
  /** What they told; nothing until it is read. */
  readonly told: readonly GuestNeeds[] | undefined;
}

/** What somebody of them is allergic to and what helps them, in the team's own box; nothing where nobody told of any. */
export function FoundNeeds({ guests, told }: FoundNeedsProps) {
  const facts = guests.flatMap((guest) => {
    const value = needsWords(needsOf(guest, told));
    return value === null ? [] : [{ key: guest.id, label: guestName(guest), value }];
  });
  if (facts.length === 0) return null;
  return (
    <InternalPanel label="Allergies and access. Clients never see this." testID="found-needs">
      <FactRows isStacked items={facts} />
    </InternalPanel>
  );
}

export interface FoundRoomsProps {
  readonly projectId: string;
  readonly rooms: ReturnType<typeof useHouseholdRooms>;
}

/** Where they sleep, and at the hotel's desk the way to check them in. Nothing stands there while it is asked for. */
export function FoundRooms({ projectId, rooms }: FoundRoomsProps) {
  const { data, isError, error, refetch } = rooms;
  if (isError) {
    return <SectionError title="Their rooms" error={error} onRetry={() => void refetch()} />;
  }
  if (!data) return null;
  return (
    <Stack gap={2.5}>
      <PartName>Their rooms</PartName>
      {data.rooms.length === 0 ? (
        <Text className="text-md">{noRoomWords(data)}</Text>
      ) : (
        <HomeRooms projectId={projectId} rooms={data.rooms} />
      )}
    </Stack>
  );
}

interface HereProps {
  readonly projectId: string;
  readonly journey: Journey;
  /** They come on several journeys, so the button says whom it is about. */
  readonly isOneOfMany: boolean;
  /** Something else of the card is its gold button just now. */
  readonly isQuiet: boolean;
}

/** One press for those of one journey who stand there now. */
function TheyAreHere({ projectId, journey, isOneOfMany, isQuiet }: HereProps) {
  const { mark, isPending } = useMarkHere(projectId);
  const names = stillTravelling(journey).map(({ name }) => name);
  return (
    <Button
      fullWidth
      variant={isOneOfMany || isQuiet ? "secondary" : "primary"}
      loading={isPending}
      onPress={() => mark(journey, true)}
      testID={`found-here-${journey.id}`}
    >
      {isOneOfMany ? `Here: ${names.join(", ")}` : "They’re here"}
    </Button>
  );
}

export interface FoundTravelProps {
  readonly household: Pick<Household, "id" | "projectId">;
  /** Say that they are here. */
  readonly canMark: boolean;
  /** They are let in at a function today, which is what is pressed first. */
  readonly isQuiet: boolean;
}

/** How they come and go home, which car they have, and one press to say that they are here once it is their day. */
export function FoundTravel({ household, canMark, isQuiet }: FoundTravelProps) {
  const { id, projectId } = household;
  const now = useMinute();
  const { canRead } = useCarPermissions(undefined);
  const cars = useWeddingCars(projectId, { enabled: canRead }).data;
  const { data, isError, error, refetch } = useHouseholdTravel(projectId, id);
  if (isError) {
    return <SectionError title="Their journeys" error={error} onRetry={() => void refetch()} />;
  }
  if (!data) return null;
  const toMark = canMark ? toMarkHere(data.journeys, now) : [];
  return (
    <Stack gap={2.5}>
      <PartName>Their journeys</PartName>
      {data.journeys.length === 0 ? (
        <Text className="text-md">They have not said how they come.</Text>
      ) : (
        <FactRows isStacked items={data.journeys.map((journey) => journeyFact(journey, cars))} />
      )}
      {toMark.map((journey) => (
        <TheyAreHere
          key={journey.id}
          {...{ projectId, journey, isQuiet }}
          isOneOfMany={toMark.length > 1}
        />
      ))}
    </Stack>
  );
}
