import { useClientHouseholdRooms } from "@ampm/api-client";
import { SectionError } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";

import { householdRoomRows, ROOM_STANDINGS } from "./family-rooms.format";
import { HouseholdPart } from "./household-part";

const TITLE = "Where they sleep";

export interface HouseholdRoomsProps {
  readonly projectId: string;
  /** The household that is open; null for none. */
  readonly householdId: string | null;
}

/**
 * Where one household of the family's list sleeps (CP-32, D-385): whether it has a room, and which kind, with its people
 * and nights. Nothing for one of whom nobody comes.
 *
 *   <HouseholdRooms projectId={wedding.id} householdId={household.id} />
 */
export function HouseholdRooms({ projectId, householdId }: HouseholdRoomsProps) {
  const { data, isError, error, refetch } = useClientHouseholdRooms(projectId, householdId);
  if (isError) return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  const standing = data && ROOM_STANDINGS[data.standing];
  if (!standing) return null;
  return (
    <HouseholdPart title={TITLE} standing={standing} testID="household-sleeps">
      {data.rooms.length > 0 ? <FactRows isStacked items={householdRoomRows(data.rooms)} /> : null}
    </HouseholdPart>
  );
}
