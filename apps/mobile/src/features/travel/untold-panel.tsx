import { useState } from "react";

import { useHomesWithoutTravel } from "@ampm/api-client";
import type { HomeWithoutTravel, TravelDirection, WeddingTravel } from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";

import { HomeRow, HomesPanel } from "@/features/guests/homes-panel";

import { WAYS } from "./travel.format";

const OPTIONS = (["arrival", "departure"] as const).map((value) => ({
  value,
  label: WAYS[value].tab,
}));

const NONE: Readonly<Record<TravelDirection, string>> = {
  arrival: "Everybody who comes has said how.",
  departure: "Everybody has said how they go home.",
};

export interface UntoldPanelProps {
  readonly projectId: string;
  readonly missing: WeddingTravel["missing"];
  /** Opens the form for a home; left out for whoever may only read. */
  readonly onPick:
    ((household: HomeWithoutTravel["household"], direction: TravelDirection) => void) | undefined;
}

/**
 * The homes that come and have not said how, or how they go home, by name (Admin-Travel, D-386): tap one to write it
 * down.
 *
 *   <UntoldPanel projectId={projectId} missing={travel.missing} onPick={write} />
 */
export function UntoldPanel({ projectId, missing, onPick }: UntoldPanelProps) {
  const [direction, setDirection] = useState<TravelDirection>("arrival");
  const [search, setSearch] = useState("");
  const asked = { direction, ...(search ? { search } : {}) };
  const homes = useHomesWithoutTravel(projectId, asked, { keepPreviousData: true });
  return (
    <HomesPanel
      title="Haven’t said yet"
      {...{ homes, search }}
      count={missing?.[direction]}
      none={NONE[direction]}
      onSearch={setSearch}
      tools={
        <SegmentedControl
          accessibilityLabel="Which way"
          options={OPTIONS}
          value={direction}
          onChange={(value) => setDirection(value as TravelDirection)}
          fullWidth
          size="sm"
          testID="untold-way"
        />
      }
      row={({ household, people }) => (
        <HomeRow
          key={household.id}
          title={`${household.name}, ${people.length}`}
          line={people.map(({ name }) => name).join(", ")}
          onPress={onPick && (() => onPick(household, direction))}
          hint="Opens how they travel"
          testID={`untold-${household.id}`}
        />
      )}
      testID="untold"
    />
  );
}
