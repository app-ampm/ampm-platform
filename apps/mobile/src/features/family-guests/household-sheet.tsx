import { useClientHousehold } from "@ampm/api-client";
import type { ClientHousehold } from "@ampm/core";
import { SectionError, Sheet, Skeleton, Stack, Text } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";

import { AskRsvpTeam } from "./ask-rsvp-team";
import { householdLine, REPLY_CHIPS } from "./family-guests.format";
import { HouseholdPart } from "./household-part";
import { HouseholdPeople } from "./household-people";
import { HouseholdRooms } from "./household-rooms";
import { HouseholdTravel } from "./household-travel";
import { useShownGuests } from "./use-shown-guests";

const WHO = "Who is in it";

interface PeopleProps {
  readonly projectId: string;
  readonly householdId: string | null;
}

function People({ projectId, householdId }: PeopleProps) {
  const { data, isError, error, refetch } = useClientHousehold(projectId, householdId);
  const functions = useShownGuests(projectId).numbers?.functions ?? [];
  if (isError) return <SectionError title={WHO} error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-32 w-full rounded-md" testID="household-loading" />;
  return (
    <HouseholdPart title={WHO}>
      <HouseholdPeople people={data.guests} order={functions.map(({ id }) => id)} />
    </HouseholdPart>
  );
}

export interface HouseholdSheetProps {
  readonly projectId: string;
  /** The one that is open; null for none. */
  readonly household: ClientHousehold | null;
  readonly onClose: () => void;
}

/**
 * One household of the family's list (CP-32, AHousehold): who is invited to what, what each said, where they sleep and
 * how they travel. Only to read: AMPM changes the list, so the way to tell them stands at its foot.
 *
 *   <HouseholdSheet projectId={wedding.id} household={opened} onClose={close} />
 */
export function HouseholdSheet({ projectId, household, onClose }: HouseholdSheetProps) {
  // Its words stay while it slides away.
  const shown = useLast(household);
  const of = { projectId, householdId: shown?.id ?? null };
  return (
    <Sheet
      open={household !== null}
      onClose={onClose}
      title={shown?.name ?? ""}
      testID="household-sheet"
    >
      <Stack gap={8}>
        {shown ? (
          <Text className="text-md">
            {`${householdLine(shown)}. ${REPLY_CHIPS[shown.reply].label}.`}
          </Text>
        ) : null}
        <People {...of} />
        <HouseholdRooms {...of} />
        <HouseholdTravel {...of} people={shown?.people ?? 0} />
        <AskRsvpTeam projectId={projectId} variant="secondary" testID="household-ask" />
      </Stack>
    </Sheet>
  );
}
