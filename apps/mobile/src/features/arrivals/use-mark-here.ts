import { useMarkArrived } from "@ampm/api-client";
import type { Journey } from "@ampm/core";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

const STAY = (): void => undefined;

/**
 * Says that a household is here, or that this was pressed by mistake (D-390); `onDone` closes the sheet it was said from.
 *
 *   const { mark, isPending } = useMarkHere(projectId, close);
 *   mark(journey, true);
 */
export function useMarkHere(projectId: string, onDone: () => void = STAY) {
  const arrived = useMarkArrived(projectId);
  const send = useSheetChange(onDone);
  const mark = ({ id: journeyId, household }: Journey, isHere: boolean): void => {
    if (arrived.isPending) return;
    send(arrived, { journeyId, isHere }, () => ({
      title: `${household.name}: ${isHere ? "here" : "not here yet"}`,
      tone: "success",
    }));
  };
  return { mark, isPending: arrived.isPending };
}
