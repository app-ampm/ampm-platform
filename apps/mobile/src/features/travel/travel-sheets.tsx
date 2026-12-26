import { useCancelJourney } from "@ampm/api-client";
import { journeyName, type Journey, type Trip, type WeddingCars } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { tripCarSummary } from "@/features/cars/cars.format";
import { carsOfTrip, hasCars } from "@/features/cars/trip-cars";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { JourneyTarget } from "./journey-form";
import { JourneyFormSheet } from "./journey-form-sheet";
import { LateSheet } from "./late-sheet";
import { TripSheet } from "./trip-sheet";
import { tripWith } from "./travel-days";

/** Which sheet is open, and on what: one at a time. */
export type TravelSheet =
  | { readonly sheet: "trip"; readonly journeyId: string }
  | { readonly sheet: "late"; readonly journeyId: string }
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
  /** The wedding's cars, on a page that reads them. */
  readonly cars?: WeddingCars | undefined;
  /** Sends a car for a flight; offered while somebody on it has none. */
  readonly onGive?: ((trip: Trip) => void) | undefined;
  readonly open: TravelSheet | null;
  readonly onOpen: (sheet: TravelSheet | null) => void;
}

/**
 * Every sheet of a wedding's travel, on its own page and on a household's.
 *
 *   <TravelSheets {...{ projectId, journeys, canChange, open }} onOpen={setOpen} />
 */
export function TravelSheets(props: TravelSheetsProps) {
  const { projectId, journeys, canChange, cars, onGive, open, onOpen } = props;
  const tripOf = (sheet: "trip" | "late") =>
    open?.sheet === sheet ? tripWith(journeys, open.journeyId) : null;
  const trip = tripOf("trip");
  const close = (): void => onOpen(null);
  return (
    <>
      <TripSheet
        projectId={projectId}
        trip={trip}
        car={trip && cars && tripCarSummary(carsOfTrip(trip, cars))}
        onGive={trip && cars && !hasCars(trip, cars) ? onGive : undefined}
        onClose={close}
        onChange={
          canChange
            ? (journey) => onOpen({ sheet: "form", target: { ...journey, journey } })
            : undefined
        }
        onLate={canChange ? ({ id }) => onOpen({ sheet: "late", journeyId: id }) : undefined}
      />
      <LateSheet projectId={projectId} trip={tripOf("late")} onClose={close} />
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
