import { useAddJourney, useChangeJourney, useHouseholdTravel } from "@ampm/api-client";
import type { HouseholdTravel, TravelDirection } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkJourney,
  draftFromJourney,
  fieldWords,
  JOURNEY_FIELD_ORDER,
  journeyBody,
  journeyChanges,
  type JourneyErrors,
  type JourneyTarget,
} from "./journey-form";
import { journeyName } from "./travel.format";

export interface JourneyFormTarget {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly target: JourneyTarget | null;
  readonly onClose: () => void;
}

const NO_ERRORS: JourneyErrors = {};

/** The household as it is read when the sheet opens, and the draft that begins from it. */
function useJourneyDraft({ projectId, target }: Pick<JourneyFormTarget, "projectId" | "target">) {
  const shown = useLast(target);
  const home = useHouseholdTravel(projectId, shown?.household.id ?? "", {
    enabled: target !== null,
  });
  const isReady = target !== null && home.data !== undefined;
  const source = useAtOpening(isReady, { target, home: home.data });
  return { shown, home, isReady, source, ...useSheetDraft(isReady, source, draftFromJourney) };
}

/** What each person of the household is on already that way, to say that they leave it. */
function useOthers(
  { home, shown }: Pick<ReturnType<typeof useJourneyDraft>, "home" | "shown">,
  direction: TravelDirection,
): ReadonlyMap<string, string> {
  const others = (home.data?.journeys ?? []).filter(
    (journey) => journey.direction === direction && journey.id !== shown?.journey?.id,
  );
  return new Map(
    others.flatMap((journey) =>
      journey.people.map(({ guestId }) => [guestId, journeyName(journey)] as const),
    ),
  );
}

/** Who is ticked once somebody is put on it or taken off, in the household's own order. */
const ticked = (
  people: HouseholdTravel["people"],
  on: readonly string[],
  changed: string,
  isOn: boolean,
): readonly string[] =>
  people.map(({ guestId }) => guestId).filter((id) => (id === changed ? isOn : on.includes(id)));

/**
 * The state, the checks and the save of one journey: a new one is for those of the household who have not said how they
 * travel, an edit sends only what it changed, and one that changed nothing closes the sheet.
 *
 *   const form = useJourneyForm({ projectId, target: { household, direction: "arrival", journey: null }, onClose });
 */
export function useJourneyForm({ projectId, target, onClose }: JourneyFormTarget) {
  const { shown, home, isReady, source, ...sheet } = useJourneyDraft({ projectId, target });
  const { draft, patch, showErrors, setShowErrors } = sheet;
  const direction = shown?.direction ?? "arrival";
  const words = fieldWords(direction, draft.mode);
  const add = useAddJourney(projectId);
  const update = useChangeJourney(projectId);
  const send = useSheetChange(onClose);
  const checks = useBlockedSave(words, JOURNEY_FIELD_ORDER);
  const errors = checkJourney(draft);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    if (!isReady || !source.target || isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const { household, journey } = source.target;
    const saved = () => ({ title: `${household.name}: saved`, tone: "success" }) as const;
    if (!journey) return send(add, journeyBody(draft, source.target), saved);
    const change = journeyChanges(draft, source);
    if (Object.keys(change).length === 0) return onClose();
    send(update, { journeyId: journey.id, change }, saved);
  };
  return {
    shown,
    home,
    direction,
    isReady,
    people: source.home?.people ?? [],
    others: useOthers({ home, shown }, direction),
    draft,
    patch,
    toggle: (guestId: string, isOn: boolean): void =>
      patch({ guestIds: ticked(source.home?.people ?? [], draft.guestIds, guestId, isOn) }),
    words,
    errors: showErrors ? errors : NO_ERRORS,
    fieldRef: checks.fieldRef,
    isPending,
    submit,
  };
}

export type JourneyForm = ReturnType<typeof useJourneyForm>;
