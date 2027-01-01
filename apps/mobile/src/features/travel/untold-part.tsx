import { useState } from "react";

import { useHomesWithoutTravel } from "@ampm/api-client";
import type { HomeWithoutTravel, TravelDirection, WeddingTravel } from "@ampm/core";
import { Section, SectionError, SegmentedControl } from "@ampm/ui";

import { HomesToDo, HomeToDoRow } from "@/features/rooming/homes-to-do";

import { WAYS } from "./travel.format";

const TITLE = "Haven’t said yet";
/** As many as leave the cars in sight on a phone. */
const AT_FIRST = 6;

const NONE: Readonly<Record<TravelDirection, string>> = {
  arrival: "Everybody who comes has said how.",
  departure: "Everybody has said how they go home.",
};

interface WayProps {
  readonly missing: WeddingTravel["missing"];
  readonly direction: TravelDirection;
  readonly onDirection: (direction: TravelDirection) => void;
}

/** Those who come, or those who go home, each with how many people have not said. */
function Way({ missing, direction, onDirection }: WayProps) {
  return (
    <SegmentedControl
      accessibilityLabel="Which way"
      options={(["arrival", "departure"] as const).map((value) => ({
        value,
        label: WAYS[value].tab,
        badge: missing?.[value] || undefined,
      }))}
      value={direction}
      onChange={(value) => onDirection(value as TravelDirection)}
      size="sm"
      testID="untold-way"
    />
  );
}

type Pick = (household: HomeWithoutTravel["household"], direction: TravelDirection) => void;

export interface UntoldPartProps {
  readonly projectId: string;
  readonly missing: WeddingTravel["missing"];
  /** Opens the form for a home; left out for whoever may only read. */
  readonly onPick: Pick | undefined;
}

/**
 * The homes that come and have not said how, or how they go home, by name (ATravel, D-386): press one to write it down.
 *
 *   <UntoldPart projectId={projectId} missing={travel.missing} onPick={write} />
 */
export function UntoldPart({ projectId, missing, onPick }: UntoldPartProps) {
  const [direction, setDirection] = useState<TravelDirection>("arrival");
  const [search, setSearch] = useState("");
  const asked = { direction, ...(search ? { search } : {}) };
  const homes = useHomesWithoutTravel(projectId, asked, { keepPreviousData: true });
  if (homes.isError) {
    return <SectionError title={TITLE} error={homes.error} onRetry={homes.refetch} />;
  }
  return (
    <Section
      title={TITLE}
      trailing={<Way {...{ missing, direction }} onDirection={setDirection} />}
      testID="untold"
    >
      <HomesToDo
        key={direction}
        {...{ homes, search }}
        none={NONE[direction]}
        onSearch={setSearch}
        atFirst={AT_FIRST}
        row={({ household, people }) => (
          <HomeToDoRow
            key={household.id}
            title={`${household.name}, ${people.length}`}
            line={people.map(({ name }) => name).join(", ")}
            onPress={onPick && (() => onPick(household, direction))}
            hint="Opens how they travel"
            action="Write it down"
            testID={`untold-${household.id}`}
          />
        )}
        testID="untold"
      />
    </Section>
  );
}
