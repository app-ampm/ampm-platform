import { useTellLate } from "@ampm/api-client";
import type { Journey, Trip } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { checkLate, comesTo, draftFromLate, LATE_LABELS, lateName, stillOn } from "./late-form";

export interface LateFormTarget {
  readonly projectId: string;
  /** The flight, train or drive it is about; null while the sheet is closed. */
  readonly trip: Trip | null;
  readonly onClose: () => void;
}

/**
 * The state, the checks and the save of the time a flight is expected at now.
 *
 *   const form = useLateForm({ projectId, trip, onClose });
 */
export function useLateForm({ projectId, trip, onClose }: LateFormTarget) {
  const isOpen = trip !== null;
  const journeys = useAtOpening(isOpen, stillOn(trip));
  const shown = useLast(isOpen ? journeys : null) ?? [];
  const [first] = shown;
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, first, draftFromLate);
  const tell = useTellLate(projectId);
  const send = useSheetChange(onClose);
  const checks = useBlockedSave(LATE_LABELS, ["time"]);
  const errors = checkLate(draft);
  const say = (journey: Journey, time: string | null): void => {
    if (tell.isPending) return;
    const words = (time !== null && comesTo(journey, { time })) || "On time";
    send(tell, { journeyId: journey.id, time }, () => ({
      title: `${lateName(journey)}: ${words.toLowerCase()}`,
      tone: "success",
    }));
  };
  const submit = (): void => {
    setShowErrors(hasErrors(errors));
    if (!first || checks.blocked(errors)) return;
    say(first, draft.time);
  };
  return {
    journeys: shown,
    first,
    draft,
    patch,
    error: showErrors ? errors.time : undefined,
    comesTo: first ? comesTo(first, draft) : null,
    fieldRef: checks.fieldRef,
    isPending: tell.isPending,
    submit,
    /** Says that it is on time after all; left out while it is not said to be late. */
    onTime: first && first.lateBy !== null ? () => say(first, null) : undefined,
  };
}
