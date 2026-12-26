import { useClientHousehold } from "@ampm/api-client";
import type { ClientHousehold, ClientHouseholdDetail } from "@ampm/core";
import { Row, SectionError, Sheet, Skeleton, Stack, StatusChip, Text } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";

import { HouseholdRooms } from "./household-rooms";
import { HouseholdTravel } from "./household-travel";
import { householdLine, REPLY_CHIPS } from "./family-guests.format";

type Person = ClientHouseholdDetail["guests"][number];

/** One of them, with what they said of each function they are asked to. */
function PersonAnswers({ person }: { readonly person: Person }) {
  return (
    <Stack gap={2} className="border-t border-subtle pt-3" testID={`household-person-${person.id}`}>
      <Text weight="extrabold" accessibilityRole="header">
        {person.name}
      </Text>
      {person.answers.map(({ id, name, reply }) => (
        <Row
          key={id}
          gap={3}
          justify="between"
          accessible
          accessibilityLabel={`${name}: ${REPLY_CHIPS[reply].label}`}
        >
          <Text className="shrink">{name}</Text>
          <StatusChip {...REPLY_CHIPS[reply]} size="sm" />
        </Row>
      ))}
    </Stack>
  );
}

function People({ projectId, household }: Pick<HouseholdSheetProps, "projectId" | "household">) {
  const { data, isError, error, refetch } = useClientHousehold(projectId, household?.id ?? null);
  if (isError)
    return <SectionError title="Who is in it" error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-32 w-full" testID="household-loading" />;
  return data.guests.map((person) => <PersonAnswers key={person.id} person={person} />);
}

export interface HouseholdSheetProps {
  readonly projectId: string;
  /** The one that is open; null for none. */
  readonly household: ClientHousehold | null;
  readonly onClose: () => void;
}

/**
 * One household of the family's list (CP-32): who is invited to what, what each said, how they travel and where they
 * sleep. Only to read: AMPM changes the list.
 *
 *   <HouseholdSheet projectId={wedding.id} household={opened} onClose={close} />
 */
export function HouseholdSheet({ projectId, household, onClose }: HouseholdSheetProps) {
  // Its words stay while it slides away.
  const shown = useLast(household);
  return (
    <Sheet
      open={household !== null}
      onClose={onClose}
      title={shown?.name ?? ""}
      testID="household-sheet"
    >
      <Stack gap={3}>
        {shown ? <Text tone="muted">{householdLine(shown)}</Text> : null}
        <People projectId={projectId} household={shown} />
        <HouseholdTravel projectId={projectId} householdId={shown?.id ?? null} />
        <HouseholdRooms projectId={projectId} householdId={shown?.id ?? null} />
      </Stack>
    </Sheet>
  );
}
