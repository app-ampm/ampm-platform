import { useCancelJourney } from "@ampm/api-client";
import type { Journey } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { JourneyTarget } from "./journey-form";
import { JourneyFormSheet } from "./journey-form-sheet";
import { journeyName } from "./travel.format";
import { TripSheet } from "./trip-sheet";
import { tripWith } from "./travel-days";

/** Which sheet is open, and on what: one at a time. */
export type TravelSheet =
  | { readonly sheet: "trip"; readonly journeyId: string }
  | { readonly sheet: "form"; readonly target: JourneyTarget }
  | { readonly sheet: "call-off"; readonly journey: Journey };

interface CallOffProps {
  readonly projectId: string;
  readonly journey: Journey | null;
  readonly onClose: () => void;
}

function CallOffSheet({ projectId, journey, onClose }: CallOffProps) {
  const shown = useLast(journey);
  const cancel = useCancelJourney(projectId);
  const send = useSheetChange(onClose);
  if (!shown) return null;
  const { household, id } = shown;
  const callOff = (): void =>
    send(cancel, id, () => ({ title: `${household.name}: taken off`, tone: "success" }));
  return (
    <ConfirmSheet
      open={journey !== null}
      onClose={onClose}
      title={`Take ${household.name} off ${journeyName(shown)}?`}
      description="They are then among those who have not said how they travel, until you write it down again."
      confirmLabel="Take them off"
      destructive
      loading={cancel.isPending}
      onConfirm={callOff}
      testID="journey-call-off-sheet"
    />
  );
}

export interface TravelSheetsProps {
  readonly projectId: string;
  /** The journeys the page shows, to find the one that was pressed as it now stands. */
  readonly journeys: readonly Journey[];
  readonly canChange: boolean;
  readonly open: TravelSheet | null;
  readonly onOpen: (sheet: TravelSheet | null) => void;
}

/**
 * Every sheet of a wedding's travel, on its own page and on a household's.
 *
 *   <TravelSheets {...{ projectId, journeys, canChange, open }} onOpen={setOpen} />
 */
export function TravelSheets(props: TravelSheetsProps) {
  const { projectId, journeys, canChange, open, onOpen } = props;
  const close = (): void => onOpen(null);
  return (
    <>
      <TripSheet
        projectId={projectId}
        trip={open?.sheet === "trip" ? tripWith(journeys, open.journeyId) : null}
        onClose={close}
        onChange={
          canChange
            ? (journey) => onOpen({ sheet: "form", target: { ...journey, journey } })
            : undefined
        }
      />
      <JourneyFormSheet
        projectId={projectId}
        target={open?.sheet === "form" ? open.target : null}
        onClose={close}
        onCallOff={(journey) => onOpen({ sheet: "call-off", journey })}
      />
      <CallOffSheet
        projectId={projectId}
        journey={open?.sheet === "call-off" ? open.journey : null}
        onClose={close}
      />
    </>
  );
}
