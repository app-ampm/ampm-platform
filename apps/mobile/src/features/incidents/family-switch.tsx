import { useChangeIncident } from "@ampm/api-client";
import type { Incident } from "@ampm/core";
import { Toggle } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface FamilySwitchProps {
  readonly projectId: string;
  readonly incident: Pick<Incident, "id" | "isShownToFamily">;
}

const stay = (): void => undefined;

/**
 * Whether the family reads of an incident (AC-14.4), off until somebody who runs the wedding turns it on: its name and
 * whether it is fixed, and nothing else of it.
 *
 *   <FamilySwitch projectId={projectId} incident={incident} />
 */
export function FamilySwitch({ projectId, incident }: FamilySwitchProps) {
  const { id: incidentId, isShownToFamily } = incident;
  const update = useChangeIncident(projectId);
  const change = useSheetChange(stay);
  const turn = (isShown: boolean): void => {
    if (update.isPending) return;
    const title = isShown ? "The family reads of it now" : "The family doesn’t read of it any more";
    change(update, { incidentId, change: { isShownToFamily: isShown } }, () => ({
      ...{ title, tone: "success" },
    }));
  };
  return (
    <Toggle
      label="The family reads of it"
      description="Its name, and whether it is fixed. Never what it says, who has it or how bad it is."
      value={isShownToFamily}
      disabled={update.isPending}
      onValueChange={turn}
      className="min-h-14"
      testID="incident-family"
    />
  );
}
