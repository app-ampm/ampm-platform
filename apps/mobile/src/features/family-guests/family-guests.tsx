import { View } from "react-native";

import { hasOwnWedding, useMe } from "@ampm/api-client";
import type { ClientGuestNumbers } from "@ampm/core";
import { EmptyState, ShareBar, Skeleton, Stack, Text } from "@ampm/ui";

import { OwnWeddingError } from "@/features/own-weddings/own-wedding-error";
import { useWindowClass } from "@/navigation/use-window-class";

import { AskRsvpTeam } from "./ask-rsvp-team";
import { invitedLine, replyParts } from "./family-guests.format";
import { FamilyRooms } from "./family-rooms";
import { FamilyTravel } from "./family-travel";
import { FunctionBars } from "./function-bars";
import { GuestTiles } from "./guest-tiles";
import { HouseholdsCard } from "./households-card";
import { useShownGuests } from "./use-shown-guests";

function GuestsLoading() {
  return (
    <Stack
      gap={4.5}
      testID="guests-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your guests"
    >
      <Skeleton className="h-16 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </Stack>
  );
}

interface ShownProps {
  readonly projectId: string;
  readonly numbers: ClientGuestNumbers;
}

interface NumbersProps extends ShownProps {
  /** Their own wedding; the sample one has no rooms and no journeys to read. */
  readonly isTheirs: boolean;
}

/** The numbers, with the way to ask under them on a phone; at a desk it stands beside the title. */
function Numbers({ projectId, numbers, isTheirs }: NumbersProps) {
  const { isWide } = useWindowClass();
  return (
    <Stack gap={4.5} className="min-w-0 flex-1">
      <FunctionBars functions={numbers.functions} />
      <GuestTiles numbers={numbers} />
      {isTheirs ? <FamilyTravel projectId={projectId} /> : null}
      {isTheirs ? <FamilyRooms projectId={projectId} /> : null}
      {isWide ? null : <AskRsvpTeam projectId={projectId} fullWidth />}
      <Text tone="muted" align={isWide ? "left" : "center"}>
        Only our RSVP team can change the list.
      </Text>
    </Stack>
  );
}

function ShownGuests({ projectId, numbers }: ShownProps) {
  // The sample wedding has numbers, and nobody of its own to list (permission-matrix §6).
  const isTheirs = hasOwnWedding(useMe().data);
  return (
    <Stack gap={4.5} testID="family-guests">
      <Stack gap={2.5}>
        <ShareBar hasShortWords parts={replyParts(numbers.people)} testID="guests-replies" />
        <Text>{invitedLine(numbers.people)}</Text>
      </Stack>
      <View className="gap-4.5 lg:flex-row lg:items-start lg:gap-7">
        <Numbers {...{ projectId, numbers, isTheirs }} />
        {isTheirs ? (
          <View className="lg:w-2/5 xl:w-1/3">
            <HouseholdsCard projectId={projectId} />
          </View>
        ) : null}
      </View>
    </Stack>
  );
}

/**
 * Who comes to the family's wedding (CP-31, CP-33, App-Guests and Portal-Guests, D-377): how many, to which function,
 * what each household said, on which day they come, and how many rooms are given out. Only to read, and there once AMPM shows it.
 *
 *   <FamilyGuests projectId={wedding.id} />
 */
export function FamilyGuests({ projectId }: { readonly projectId: string }) {
  const { numbers, isShown, isNotYet, error, refetch } = useShownGuests(projectId);
  if (numbers && isShown) return <ShownGuests projectId={projectId} numbers={numbers} />;
  if (error) return <OwnWeddingError error={error} onRetry={refetch} />;
  if (!isNotYet) return <GuestsLoading />;
  return (
    <EmptyState
      title="Your guests show here once we share them"
      description="We invite every household and count who comes. Then you see it here, function by function."
      testID="family-guests-empty"
    />
  );
}
