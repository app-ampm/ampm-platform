import { PartyRow, type PartyMark } from "@/features/travel/party-row";

import { carFault, homeWords, leavingSummary, lineOf, standingWord } from "./departures.format";
import type { Leaving } from "./leaving";
import { useDeparted } from "./use-departed";

/** How many have left, and that they have no car while they are here. */
function marksOf(leaving: Leaving): readonly PartyMark[] {
  const standing = standingWord(leaving);
  const fault = carFault(leaving);
  return [
    ...(standing === null ? [] : [{ key: "standing", ...standing }]),
    ...(fault === null ? [] : [{ key: "car", label: fault, tone: "danger" } as const]),
  ];
}

export interface LeavingRowProps {
  readonly projectId: string;
  readonly leaving: Leaving;
  readonly onOpen: (key: string) => void;
  /** Somebody of them is still here on their day, and the reader may say that they left. */
  readonly canMark: boolean;
  /** The first of those: the one gold button of the page. */
  readonly isNext: boolean;
}

/**
 * One household that goes home (drawn as those who come): what takes them, where they slept, and one press to say that
 * they have left.
 *
 *   <LeavingRow projectId={id} leaving={leaving} onOpen={open} canMark isNext={false} />
 */
export function LeavingRow(props: LeavingRowProps) {
  const { projectId, leaving, onOpen, canMark, isNext } = props;
  const { say, isPending } = useDeparted(projectId);
  const { key, home, here, journey } = leaving;
  return (
    <PartyRow
      title={homeWords(leaving)}
      line={lineOf(leaving)}
      time={journey?.time ?? null}
      marks={marksOf(leaving)}
      summary={leavingSummary(leaving)}
      onOpen={() => onOpen(key)}
      press={
        canMark
          ? {
              label: "They’ve left",
              said: `${home.household.name}: left`,
              onPress: () => say(leaving, here, "left"),
              isPending,
              isNext,
              testID: `leaving-left-${key}`,
            }
          : null
      }
      testID={`leaving-${key}`}
    />
  );
}
