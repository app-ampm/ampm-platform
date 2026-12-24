import { useMemo, useState } from "react";

import { useShareVendorProposal, useVendorProposalPlaces } from "@ampm/api-client";
import type { Money, VendorProposalItem, WeddingProjectStaffView } from "@ampm/core";

import { useAnswerDay } from "@/features/wedding-approvals/use-answer-day";
import { useAskedPrice } from "@/features/wedding-budget/use-asked-size";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { likelyPlace, placeHelp, placeOf, placeOptions, type PlaceFor } from "./price-place";

export interface SharePriceProps extends PlaceFor {
  readonly wedding: WeddingProjectStaffView;
  /** The draft that is shared. */
  readonly draft: VendorProposalItem;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

const nothingChosen = (): { readonly chosen: string | null } => ({ chosen: null });

/** Where the price goes: the likely place until the person takes another. */
function usePlace({ wedding, option, options, versions, isOpen }: SharePriceProps) {
  const places = useVendorProposalPlaces(wedding.id);
  const { draft, patch } = useSheetDraft(isOpen, null, nothingChosen);
  const likely = useMemo(
    () => (places.data ? likelyPlace(places.data, { option, options, versions }) : null),
    [places.data, option, options, versions],
  );
  const key = draft.chosen ?? likely;
  return {
    places,
    key,
    options: places.data ? placeOptions(places.data, { option }) : [],
    help: places.data ? placeHelp(places.data, key, { option, versions }) : undefined,
    choose: (chosen: string): void => patch({ chosen }),
  };
}

/** How far their yes would move what they agreed to on that line; a new line moves nothing. */
function useSize(wedding: WeddingProjectStaffView, key: string | null, amount: Money) {
  const place = key === null ? null : placeOf(key);
  return useAskedPrice(wedding, place && "lineId" in place ? place.lineId : null, amount);
}

/**
 * Sharing a price: the place in the budget, the day an answer is wanted by, and how far the change goes.
 *
 *   const form = useSharePrice(props);
 */
export function useSharePrice(props: SharePriceProps) {
  const { wedding, option, draft, isOpen, onClose } = props;
  const place = usePlace(props);
  const [isMissing, setMissing] = useState(false);
  const answerDay = useAnswerDay(isOpen, draft.validUntil);
  const size = useSize(wedding, isOpen ? place.key : null, draft.amount);
  const share = useShareVendorProposal(wedding.id, draft.id);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    const { key } = place;
    setMissing(key === null);
    if (share.isPending || key === null || size?.isBlocked || !answerDay.isFine()) return;
    const { day } = answerDay;
    const body = { budget: placeOf(key), ...(day ? { answerBy: day } : {}) };
    change(share, body, () => ({
      title: `The family is asked about ${option.vendor.name}’s price`,
      tone: "success",
    }));
  };
  const placeError = isMissing && place.key === null ? "Choose where it goes" : undefined;
  return { place, placeError, answerDay, size, isPending: share.isPending, submit };
}
