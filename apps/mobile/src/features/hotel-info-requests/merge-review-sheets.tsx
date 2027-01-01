import type {
  HotelInfoRequestFullView,
  HotelMergeEditValue,
  HotelMergeItem,
  HotelMergePreview,
  HotelMergeSummary,
} from "@ampm/core";

import { MergeApplyConfirm } from "./merge-apply-confirm";
import { MergeConfirmSheet } from "./merge-confirm-sheet";
import { MergeEditSheet } from "./merge-edit-sheet";
import { withDecision } from "./merge-review.model";
import { withRowChoice } from "./merge-rows.model";
import type { MergeReviewState } from "./use-merge-review";

export interface MergeReviewSheetsProps {
  readonly request: Pick<HotelInfoRequestFullView, "id" | "reference">;
  readonly review: MergeReviewState;
  readonly preview: HotelMergePreview;
  readonly onMerged: (summary: HotelMergeSummary) => void;
}

/**
 * The merge review's sheets, drawn once outside the page's columns: writing a value of the team's own, recording a
 * contact's call, and the question before what was chosen is saved.
 *
 *   {review.preview.data ? <MergeReviewSheets request={request} review={review} preview={…} onMerged={…} /> : null}
 */
export function MergeReviewSheets({ request, review, preview, onMerged }: MergeReviewSheetsProps) {
  const { saver, sheet, closeSheet } = review;
  const saveEdit = (item: HotelMergeItem, value: HotelMergeEditValue): void => {
    const next = item.options.includes("edit")
      ? withDecision(preview.draft, item, "edit", { value })
      : withRowChoice(preview.draft, item, { value });
    saver.save(next, closeSheet);
  };
  return (
    <>
      <MergeEditSheet
        item={sheet?.kind === "edit" ? sheet.item : null}
        saving={saver.saving}
        onClose={closeSheet}
        onSave={saveEdit}
      />
      <MergeConfirmSheet
        requestId={request.id}
        item={sheet?.kind === "call" ? sheet.item : null}
        onClose={closeSheet}
      />
      <MergeApplyConfirm
        open={sheet?.kind === "apply"}
        preview={preview}
        reference={request.reference}
        onClose={closeSheet}
        onMerged={onMerged}
        onStale={(isHotel) => (isHotel ? saver.save(preview.draft) : review.reload())}
      />
    </>
  );
}
