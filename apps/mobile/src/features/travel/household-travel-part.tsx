import { useState } from "react";

import { useHouseholdTravel, useWeddingCars } from "@ampm/api-client";
import {
  journeyName,
  type Household,
  type HouseholdTravel,
  type Journey,
  type TravelDirection,
} from "@ampm/core";
import { Button, Row, Stack, Text, useLayoutAt } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { PartGate } from "@/components/part-gate";
import { useCarPermissions } from "@/features/cars/use-car-permissions";
import { usePageLink } from "@/navigation/use-page-link";

import { journeyFact } from "./journey-fact";
import { journeysOneWay, withoutJourney } from "./journey-form";
import { travelHref, WAYS } from "./travel.format";
import { TravelSheets, type TravelSheet } from "./travel-sheets";

const TITLE = "How they travel";
const BOTH = ["arrival", "departure"] as const satisfies readonly TravelDirection[];

export interface HouseholdTravelPartProps {
  readonly household: Pick<Household, "id" | "projectId" | "name">;
  /** Write down how they come and go home. */
  readonly canWrite: boolean;
}

interface EditProps {
  readonly journey: Journey;
  readonly onPress: () => void;
}

function EditJourney({ journey, onPress }: EditProps) {
  return (
    <Button
      variant="link"
      size="sm"
      onPress={onPress}
      accessibilityLabel={`Change ${journeyName(journey)}`}
      testID={`journey-edit-${journey.id}`}
    >
      Change
    </Button>
  );
}

interface AddJourneysProps {
  readonly travel: HouseholdTravel;
  readonly onAdd: (direction: TravelDirection) => void;
}

/** A button for each way that somebody of them has not told yet. */
function AddJourneys({ travel, onAdd }: AddJourneysProps) {
  const untold = BOTH.filter((direction) => withoutJourney(travel, direction).length > 0);
  return untold.map((direction) => (
    <Button
      key={direction}
      variant="link"
      size="sm"
      onPress={() => onAdd(direction)}
      testID={`household-travel-add-${direction}`}
    >
      {WAYS[direction].how}
    </Button>
  ));
}

interface TravelReadProps extends HouseholdTravelPartProps {
  readonly travel: HouseholdTravel;
}

function TravelRead({ household, canWrite, travel }: TravelReadProps) {
  const [open, setOpen] = useState<TravelSheet | null>(null);
  const link = usePageLink();
  const isPhone = !useLayoutAt("md");
  const { id, projectId, name } = household;
  const { canRead } = useCarPermissions(undefined);
  const cars = useWeddingCars(projectId, { enabled: canRead }).data;
  const edit = (direction: TravelDirection, journey: Journey | null): void =>
    setOpen({ sheet: "form", target: { household: { id, name }, direction, journey } });
  const facts = BOTH.flatMap((direction) =>
    journeysOneWay(travel, direction).map((journey) => ({
      ...journeyFact(journey, cars),
      // How somebody came is not changed once they are here.
      trailing:
        canWrite && journey.arrivedAt === null ? (
          <EditJourney journey={journey} onPress={() => edit(direction, journey)} />
        ) : undefined,
    })),
  );
  return (
    <Stack gap={3} testID="household-travel">
      {facts.length === 0 ? <Text tone="muted">They have not said how they come.</Text> : null}
      <FactRows isStacked={isPhone} items={facts} />
      <Row gap={6} wrap>
        {canWrite ? <AddJourneys travel={travel} onAdd={(way) => edit(way, null)} /> : null}
        <Button
          variant="link"
          size="sm"
          {...link(travelHref(projectId))}
          testID="household-travel-all"
        >
          See everybody’s travel
        </Button>
      </Row>
      <TravelSheets
        {...{ projectId, open }}
        journeys={travel.journeys}
        canChange={canWrite}
        onOpen={setOpen}
      />
    </Stack>
  );
}

/**
 * How a household comes and goes home (AHouseTeam's "Travel and rooms", D-386), with the way to write it down: under the
 * page's own heading.
 *
 *   {travel.canRead ? <HouseholdTravelPart household={household} canWrite={travel.canWrite} /> : null}
 */
export function HouseholdTravelPart({ household, canWrite }: HouseholdTravelPartProps) {
  const travel = useHouseholdTravel(household.projectId, household.id);
  return (
    <PartGate title={TITLE} query={travel} testID="household-travel" isPlain>
      {(read) => <TravelRead household={household} canWrite={canWrite} travel={read} />}
    </PartGate>
  );
}
