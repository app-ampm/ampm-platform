import { useState } from "react";

import { useHotelMergePreview } from "@ampm/api-client";
import type { HotelMergeItem } from "@ampm/core";

import { useMergeDraft, type MergeDraftSaver } from "./use-merge-draft";
import { useResetOnOpen } from "./use-reset-on-open";

/** What is typed on the review's card and not saved yet; each is absent while the review's own value stands. */
export interface MergeTyping {
  /** Why details the hotel has not agreed to show are saved all the same. */
  readonly reason?: string | undefined;
  /** The new hotel's web address. */
  readonly slug?: string | undefined;
  /** The new place's name, from the moment its form is opened. */
  readonly place?: string | undefined;
}

/** The review's sheet that is open: writing one item's value, recording a contact's call, or saving it all. */
export type MergeSheet =
  { readonly kind: "edit" | "call"; readonly item: HotelMergeItem } | { readonly kind: "apply" };

/** The merge review of one form, for the parts of the page that show it: the choices, their card and their sheets. */
export interface MergeReviewState {
  readonly preview: ReturnType<typeof useHotelMergePreview>;
  readonly saver: MergeDraftSaver;
  /** Reads the review again. */
  readonly reload: () => void;
  readonly isChangedOnly: boolean;
  readonly setChangedOnly: (value: boolean) => void;
  readonly typing: MergeTyping;
  readonly type: (next: MergeTyping) => void;
  readonly sheet: MergeSheet | null;
  readonly openSheet: (sheet: MergeSheet) => void;
  readonly closeSheet: () => void;
}

/**
 * The review of a form somebody is reading, and the one saver its choices go through, so that no two drafts race. What
 * is typed and which sheet is open are held here, above the page's columns, so that turning a tablet on its side loses
 * neither. Each time somebody starts reading it begins afresh.
 *
 *   const review = useMergeReview(request.id, { enabled: request.status === "in_review" });
 */
export function useMergeReview(
  requestId: string,
  options: { readonly enabled: boolean },
): MergeReviewState {
  const preview = useHotelMergePreview(requestId, options);
  const reload = (): void => void preview.refetch();
  const saver = useMergeDraft(preview.data, reload);
  const [isChangedOnly, setChangedOnly] = useState(true);
  const [typing, setTyping] = useState<MergeTyping>({});
  const [sheet, setSheet] = useState<MergeSheet | null>(null);
  useResetOnOpen(options.enabled, () => {
    setChangedOnly(true);
    setTyping({});
    setSheet(null);
  });
  return {
    preview,
    saver,
    reload,
    isChangedOnly,
    setChangedOnly,
    typing,
    type: (next) => setTyping((now) => ({ ...now, ...next })),
    sheet,
    openSheet: setSheet,
    closeSheet: () => setSheet(null),
  };
}
