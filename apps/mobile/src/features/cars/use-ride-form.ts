import { useMemo } from "react";

import { useAddRide, useChangeRide } from "@ampm/api-client";
import type { Car, Journey, TravelDirection, WeddingCars } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type SheetDraft,
} from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { whomWords } from "./cars.format";
import {
  carChoices,
  checkRide,
  draftFromRide,
  RIDE_FIELD_ORDER,
  RIDE_LABELS,
  rideBody,
  type RideDraft,
  type RideErrors,
} from "./ride-form";
import type { RideSource, RideTarget } from "./ride-target";
import { ridersToPick } from "./riders-to-pick";

export interface RideFormTarget {
  readonly projectId: string;
  readonly journeys: readonly Journey[];
  readonly cars: WeddingCars;
  /** Null while the sheet is closed. */
  readonly target: RideTarget | null;
  readonly onClose: () => void;
}

const NO_ERRORS: RideErrors = {};

/** "Van 3 meets 9 people", once it is saved. */
function savedWords({ direction, guestIds }: RideDraft, car: Car | null): string {
  const whom = whomWords(direction, guestIds.length);
  return `${car?.name ?? "The car"} ${whom.charAt(0).toLowerCase()}${whom.slice(1)}`;
}

/** Whom it may be for, who is ticked, and how to tick them. */
function usePicks(
  source: RideSource,
  { draft, patch }: Pick<SheetDraft<RideDraft>, "draft" | "patch">,
) {
  const picks = ridersToPick(source, draft.direction);
  const toggle = (guestIds: readonly string[], isOn: boolean): void =>
    patch({
      guestIds: picks
        .map(({ guestId }) => guestId)
        .filter((id) => (guestIds.includes(id) ? isOn : draft.guestIds.includes(id))),
    });
  return {
    picks,
    people: picks.filter(({ guestId }) => draft.guestIds.includes(guestId)),
    toggle,
    /** The other way are other people, so nobody is ticked. */
    turn: (direction: TravelDirection): void => patch({ direction, guestIds: [] }),
  };
}

/**
 * The state, the checks and the save of one ride. It is sent whole, also when nothing in it changed: saving it says that
 * its people were looked at again.
 *
 *   const form = useRideForm({ projectId, journeys, cars, target, onClose });
 */
export function useRideForm({ projectId, journeys, cars, target, onClose }: RideFormTarget) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const read = useAtOpening(isOpen, { journeys, cars });
  const source = useMemo(() => ({ target: opened, ...read }), [opened, read]);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, source, draftFromRide);
  const add = useAddRide(projectId);
  const update = useChangeRide(projectId);
  const send = useSheetChange(onClose);
  const checks = useBlockedSave(RIDE_LABELS, RIDE_FIELD_ORDER);
  const picked = usePicks(source, { draft, patch });
  const car = cars.cars.find(({ id }) => id === draft.carId) ?? null;
  const errors = checkRide(draft, { car, people: picked.people });
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (!isOpen || isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const saved = () => ({ title: savedWords(draft, car), tone: "success" }) as const;
    const ride = rideBody(draft);
    if (opened?.ride) return send(update, { rideId: opened.ride.id, ride }, saved);
    send(add, ride, saved);
  };
  return {
    ride: opened?.ride ?? null,
    isOfTrip: opened !== null && (opened.ride !== null || opened.trip.length > 0),
    draft,
    patch,
    ...picked,
    choices: carChoices(cars, draft, opened?.ride ?? null),
    car,
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type RideForm = ReturnType<typeof useRideForm>;
