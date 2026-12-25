import { useState } from "react";

import { useHouseholdTravel } from "@ampm/api-client";
import {
  dayOfWeek,
  type Household,
  type HouseholdTravel,
  type Journey,
  type TravelDirection,
} from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { PartGate } from "@/components/part-gate";
import { usePageLink } from "@/navigation/use-page-link";

import { fieldWords, journeysOneWay, withoutJourney } from "./journey-form";
import { journeyName, journeyWithCity, leftWords, travelHref, WAYS } from "./travel.format";
import { TravelSheets, type TravelSheet } from "./travel-sheets";

const TITLE = "How they travel";
const BOTH = ["arrival", "departure"] as const satisfies readonly TravelDirection[];

export interface HouseholdTravelPanelProps {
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
      variant="secondary"
      size="sm"
      icon="edit"
      onPress={onPress}
      accessibilityLabel={`Change ${journeyName(journey)}`}
      testID={`journey-edit-${journey.id}`}
    />
  );
}

const journeyFact = (journey: Journey, onEdit: (() => void) | undefined): FactRow => ({
  key: journey.id,
  label: `${WAYS[journey.direction].tab}, ${journeyWithCity(journey)}`,
  value: [dayOfWeek(journey.date), journey.time].filter(Boolean).join(", "),
  detail: [
    journey.people.map(({ name }) => name).join(", "),
    journey.needsPickup ? fieldWords(journey.direction, journey.mode).needsPickup : null,
    leftWords({ journeys: [journey] }),
    journey.notes,
  ]
    .filter(Boolean)
    .join(". "),
  trailing: onEdit ? <EditJourney journey={journey} onPress={onEdit} /> : undefined,
});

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
      variant="secondary"
      size="sm"
      icon="plus"
      className="self-start"
      onPress={() => onAdd(direction)}
      testID={`household-travel-add-${direction}`}
    >
      {WAYS[direction].how}
    </Button>
  ));
}

interface TravelReadProps extends HouseholdTravelPanelProps {
  readonly travel: HouseholdTravel;
}

function TravelRead({ household, canWrite, travel }: TravelReadProps) {
  const [open, setOpen] = useState<TravelSheet | null>(null);
  const link = usePageLink();
  const { id, projectId, name } = household;
  const edit = (direction: TravelDirection, journey: Journey | null): void =>
    setOpen({ sheet: "form", target: { household: { id, name }, direction, journey } });
  const facts = BOTH.flatMap((direction) =>
    journeysOneWay(travel, direction).map((journey) =>
      journeyFact(journey, canWrite ? () => edit(direction, journey) : undefined),
    ),
  );
  return (
    <Panel title={TITLE} testID="household-travel">
      {facts.length === 0 ? <Text tone="muted">They have not said how they come.</Text> : null}
      <FactRows isStacked items={facts} />
      {canWrite ? <AddJourneys travel={travel} onAdd={(way) => edit(way, null)} /> : null}
      <Button
        variant="link"
        size="sm"
        className="self-start"
        {...link(travelHref(projectId))}
        testID="household-travel-all"
      >
        See everybody’s travel
      </Button>
      <TravelSheets
        {...{ projectId, open }}
        journeys={travel.journeys}
        canChange={canWrite}
        onOpen={setOpen}
      />
    </Panel>
  );
}

/**
 * How a household comes and goes home (TW-51, D-386), with the way to write it down.
 *
 *   {travel.canRead ? <HouseholdTravelPanel household={household} canWrite={travel.canWrite} /> : null}
 */
export function HouseholdTravelPanel({ household, canWrite }: HouseholdTravelPanelProps) {
  const travel = useHouseholdTravel(household.projectId, household.id);
  return (
    <PartGate title={TITLE} query={travel} testID="household-travel">
      {(read) => <TravelRead household={household} canWrite={canWrite} travel={read} />}
    </PartGate>
  );
}
