import { PartyRow, type PartyMark } from "@/features/travel/party-row";
import { newsOf, timeWords } from "@/features/travel/travel.format";

import { arrivingSummary, carFault, homeWords, lineOf } from "./arrivals.format";
import type { Arriving } from "./arriving";
import { useMarkHere } from "./use-mark-here";

/** Late, here, or without the car they asked for. */
function marksOf(arriving: Arriving): readonly PartyMark[] {
  const fault = carFault(arriving);
  return [
    ...newsOf([arriving.journey]),
    ...(fault === null ? [] : [{ key: "car", label: fault, tone: "danger" } as const]),
  ];
}

export interface ArrivalRowProps {
  readonly projectId: string;
  readonly arriving: Arriving;
  readonly onOpen: (journeyId: string) => void;
  /** They are to be met about now, by somebody who may say that they are here. */
  readonly canMark: boolean;
  /** The first of those: the one gold button of the page. */
  readonly isNext: boolean;
}

/**
 * One household that comes (ATravel, ACheckIn): what they are on, where they sleep, which car meets them, and one press to
 * say that they are here.
 *
 *   <ArrivalRow projectId={id} arriving={arriving} onOpen={open} canMark isNext={false} />
 */
export function ArrivalRow(props: ArrivalRowProps) {
  const { projectId, arriving, onOpen, canMark, isNext } = props;
  const { mark, isPending } = useMarkHere(projectId);
  const { journey, at } = arriving;
  return (
    <PartyRow
      title={homeWords(arriving)}
      line={lineOf(arriving)}
      time={timeWords(at)}
      marks={marksOf(arriving)}
      summary={arrivingSummary(arriving)}
      onOpen={() => onOpen(journey.id)}
      press={
        canMark
          ? {
              label: "They’re here",
              said: `${journey.household.name}: here`,
              onPress: () => mark(journey, true),
              isPending,
              isNext,
              testID: `arrival-here-${journey.id}`,
            }
          : null
      }
      testID={`arrival-${journey.id}`}
    />
  );
}
