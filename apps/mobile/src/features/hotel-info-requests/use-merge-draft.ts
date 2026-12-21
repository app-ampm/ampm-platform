import { useSaveHotelReviewDraft } from "@ampm/api-client";
import { isAppError, withOurs, type HotelMergePreview, type HotelReviewDraft } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { refusalOf } from "./info-request.refusal";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";

/** Saving the review draft: one save at a time, each over the version the review was read at. */
export interface MergeDraftSaver {
  readonly save: (next: HotelReviewDraft, onSaved?: () => void) => void;
  readonly saving: boolean;
}

/**
 * Saves each new review draft at once, over the preview's version (D-198; plan §4.6), and the answer
 * replaces the preview in the cache. While one save runs every control waits, so two drafts never race;
 * a colleague's save in between (409) reloads the review and says so, and another refusal is shown with
 * the API's own words. Each save says what of ours the reviewer had in front of them, so a colleague's
 * edit to the hotel meanwhile is asked about again and never written over (D-271).
 *
 * @example
 * const { save, saving } = useMergeDraft(preview, preview.refetch);
 * save(withDecision(preview.draft, item, "take"));
 */
export function useMergeDraft(
  preview: HotelMergePreview | undefined,
  reload: () => void,
): MergeDraftSaver {
  const toast = useToast();
  const saveDraft = useSaveHotelReviewDraft();
  const save = (next: HotelReviewDraft, onSaved?: () => void): void => {
    if (preview === undefined || saveDraft.isPending) return;
    const body = { baseVersion: preview.reviewVersion, draft: withOurs(preview, next) };
    saveDraft.mutate(
      { requestId: preview.requestId, body },
      {
        onSuccess: () => onSaved?.(),
        onError: (refused) => {
          if (isAppError(refused) && refused.code === "conflict") {
            toast.show({ title: MERGE_REVIEW_COPY.draftMoved, tone: "warning" });
            reload();
            return;
          }
          const { message } = refusalOf(refused, MERGE_REVIEW_COPY.saveFailed);
          toast.show({ title: message, tone: "danger" });
        },
      },
    );
  };
  return { save, saving: saveDraft.isPending };
}
