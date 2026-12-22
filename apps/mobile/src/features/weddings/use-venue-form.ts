import { useAddWeddingVenue, useUpdateWeddingVenue } from "@ampm/api-client";
import type { ExternalVenue } from "@ampm/core";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import {
  useBlockedSave,
  useSheetDraft,
  type BlockedSave,
} from "@/features/hotels-admin/use-sheet-form";

import { useSheetChange } from "./use-sheet-change";
import {
  checkVenue,
  draftFromVenue,
  VENUE_FIELD_LABELS,
  VENUE_FIELD_ORDER,
  venueBody,
  venueChanges,
  type VenueDraft,
  type VenueErrors,
  type VenueField,
} from "./venue-form";

export interface VenueFormTarget {
  readonly projectId: string;
  readonly open: boolean;
  /** The venue being changed; null adds one. */
  readonly venue: ExternalVenue | null;
  readonly onClose: () => void;
}

export interface VenueForm extends Pick<BlockedSave<VenueField>, "fieldRef"> {
  readonly draft: VenueDraft;
  readonly patch: (next: Partial<VenueDraft>) => void;
  /** None until a save has been blocked by the checks. */
  readonly errors: Partial<VenueErrors>;
  readonly isPending: boolean;
  readonly submit: () => void;
}

/**
 * The state, the checks and the save of a venue's sheet: an edit sends only what it changed, and one that
 * changed nothing closes the sheet.
 *
 *   const form = useVenueForm({ projectId, open, venue, onClose });
 */
export function useVenueForm({ projectId, open, venue, onClose }: VenueFormTarget): VenueForm {
  const add = useAddWeddingVenue(projectId);
  const update = useUpdateWeddingVenue(projectId);
  const change = useSheetChange(onClose);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(open, venue, draftFromVenue);
  const checks = useBlockedSave(VENUE_FIELD_LABELS, VENUE_FIELD_ORDER);
  const isPending = add.isPending || update.isPending;
  const submit = (): void => {
    const errors = checkVenue(draft);
    if (isPending) return;
    if (hasErrors(errors)) {
      setShowErrors(true);
      checks.blocked(errors);
      return;
    }
    const name = draft.name.trim();
    if (!venue) {
      const said = { title: `${name} is on this wedding`, tone: "success" } as const;
      return change(add, venueBody(draft), () => said);
    }
    const body = venueChanges(draft, venue);
    if (Object.keys(body).length === 0) return onClose();
    const said = { title: `${name} is saved`, tone: "success" } as const;
    change(update, { placeId: venue.id, body }, () => said);
  };
  const errors = showErrors ? checkVenue(draft) : {};
  return { draft, patch, errors, fieldRef: checks.fieldRef, isPending, submit };
}
