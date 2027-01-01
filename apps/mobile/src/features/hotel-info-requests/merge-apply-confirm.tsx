import { useMergeHotelInfoRequest } from "@ampm/api-client";
import {
  isAppError,
  type AppError,
  type HotelMergePreview,
  type HotelMergeSummary,
} from "@ampm/core";
import { ConfirmSheet, useToast } from "@ampm/ui";

import { refusalOf } from "./info-request.refusal";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";

const COPY = MERGE_REVIEW_COPY;

export interface MergeApplyConfirmProps {
  readonly open: boolean;
  readonly preview: HotelMergePreview;
  readonly reference: string;
  readonly onClose: () => void;
  readonly onMerged: (summary: HotelMergeSummary) => void;
  /**
   * The merge was refused since something moved. `isHotel`: the hotel itself changed under the review,
   * so what moved is to be decided again; otherwise the review has only to be read again.
   */
  readonly onStale: (isHotel: boolean) => void;
}

/** The confirm sheet's words: a live hotel changes in front of clients; a draft or a new one does not. */
function applyWords(preview: HotelMergePreview): { title: string; description: string } {
  if (preview.hotelId === null) return { title: COPY.applyNewTitle, description: COPY.applyNew };
  if (preview.hotelStatus === "active") {
    return { title: COPY.applyActiveTitle, description: COPY.applyActive };
  }
  return { title: COPY.applyDraftTitle, description: COPY.applyDraft };
}

/** Whether a refusal names what a colleague changed on the hotel since the review was read. */
function namesHotelChange(refused: AppError): boolean {
  return (refused.details ?? []).some(({ path = "" }) =>
    /^(hotel$|(contacts|rooms|venues)\.)/.test(path),
  );
}

/** The merge call: on success the summary; on a 409 the review is read again, since something moved. */
function useApply({ preview, reference, onClose, onMerged, onStale }: MergeApplyConfirmProps) {
  const toast = useToast();
  const merge = useMergeHotelInfoRequest();
  const run = (): void => {
    if (merge.isPending) return;
    const body = { planHash: preview.planHash, seen: preview.seen };
    merge.mutate(
      { requestId: preview.requestId, body },
      {
        onSuccess: (summary) => {
          onClose();
          toast.show({ title: COPY.merged(reference), tone: "success" });
          onMerged(summary);
        },
        onError: (refused) => {
          onClose();
          if (isAppError(refused) && refused.code === "conflict") {
            const isHotel = namesHotelChange(refused);
            const title = isHotel ? COPY.hotelMoved : refused.message;
            toast.show({ title, tone: "warning" });
            onStale(isHotel);
            return;
          }
          toast.show({ title: refusalOf(refused, COPY.mergeFailed).message, tone: "danger" });
        },
      },
    );
  };
  return { run, pending: merge.isPending };
}

/**
 * The question before Apply ("Clients see these changes at once" for a live hotel), then the merge on the plan and
 * what the review saw. It is drawn outside the page's columns, so a merge under way outlives a change of them.
 *
 *   <MergeApplyConfirm open={isApplying} preview={preview} reference={request.reference} … />
 */
export function MergeApplyConfirm(props: MergeApplyConfirmProps) {
  const apply = useApply(props);
  const words = applyWords(props.preview);
  return (
    <ConfirmSheet
      open={props.open}
      onClose={props.onClose}
      title={words.title}
      description={words.description}
      confirmLabel={COPY.apply}
      loading={apply.pending}
      onConfirm={apply.run}
      testID="merge-apply-confirm"
    />
  );
}
