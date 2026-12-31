import { useClientHouseholdTravel } from "@ampm/api-client";
import { SectionError } from "@ampm/ui";

import { householdJourneyRows, TRAVEL_STANDINGS } from "./family-travel.format";
import { HouseholdPart, HouseholdRows } from "./household-part";
import type { HouseholdRoomsProps } from "./household-rooms";

const TITLE = "How they travel";

export interface HouseholdTravelProps extends HouseholdRoomsProps {
  /** How many are in it. */
  readonly people: number;
}

/**
 * How one household of the family's list comes and goes home (CP-32, D-391): on which day, by what and from where, and
 * whether they are here. Nothing for one of whom nobody comes.
 *
 *   <HouseholdTravel projectId={wedding.id} householdId={household.id} people={household.people} />
 */
export function HouseholdTravel({ projectId, householdId, people }: HouseholdTravelProps) {
  const { data, isError, error, refetch } = useClientHouseholdTravel(projectId, householdId);
  if (isError) return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  if (!data || data.standing === "nobody") return null;
  return (
    <HouseholdPart
      title={TITLE}
      standing={TRAVEL_STANDINGS[data.standing]}
      testID="household-travels"
    >
      <HouseholdRows rows={householdJourneyRows(data, people)} />
    </HouseholdPart>
  );
}
