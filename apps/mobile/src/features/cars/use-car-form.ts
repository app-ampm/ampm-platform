import { useMemo } from "react";

import { useAddCar, useChangeCar } from "@ampm/api-client";
import type { Car } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  CAR_FIELD_ORDER,
  CAR_LABELS,
  carBody,
  checkCar,
  draftFromCar,
  type CarErrors,
} from "./car-form";

export interface CarFormTarget {
  readonly projectId: string;
  readonly cars: readonly Car[];
  /** The car to change, or "new"; null while the sheet is closed. */
  readonly target: Car | "new" | null;
  readonly onClose: () => void;
  /** What a saved car leads to; without it the sheet closes. */
  readonly onSaved?: (() => void) | undefined;
}

const NO_ERRORS: CarErrors = {};

/**
 * The state, the checks and the save of one of the wedding's cars. One that changed nothing closes the sheet.
 *
 *   const form = useCarForm({ projectId, cars, target: "new", onClose });
 */
export function useCarForm({ projectId, cars, target, onClose, onSaved }: CarFormTarget) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, { target, cars });
  const car = opened.target === "new" ? null : opened.target;
  const source = useMemo(() => ({ car, cars: opened.cars }), [car, opened.cars]);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, source, draftFromCar);
  const add = useAddCar(projectId);
  const update = useChangeCar(projectId);
  const send = useSheetChange(onSaved ?? onClose);
  const checks = useBlockedSave(CAR_LABELS, CAR_FIELD_ORDER);
  const errors = checkCar(draft);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (!isOpen || isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const body = carBody(draft);
    const saved = () => ({ title: `${body.name}: saved`, tone: "success" }) as const;
    if (!car) return send(add, body, saved);
    const isSame = JSON.stringify(body) === JSON.stringify(carBody(draftFromCar(source)));
    if (isSame) return onClose();
    send(update, { carId: car.id, car: body }, saved);
  };
  return {
    car,
    draft,
    patch,
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type CarForm = ReturnType<typeof useCarForm>;
