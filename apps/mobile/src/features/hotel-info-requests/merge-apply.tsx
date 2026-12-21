import { useState } from "react";

import { useMergeHotelInfoRequest, useStaffDestinations } from "@ampm/api-client";
import {
  HOTEL_MERGE_VERIFY_GROUPS,
  HOTEL_MERGE_VERIFY_LABELS,
  isAppError,
  type AppError,
  type HotelMergePreview,
  type HotelMergeSummary,
  type HotelReviewDraft,
} from "@ampm/core";
import {
  Button,
  Callout,
  Checkbox,
  ConfirmSheet,
  Input,
  Select,
  Stack,
  Text,
  useToast,
} from "@ampm/ui";

import { Panel } from "@/components/panel";

import { refusalOf } from "./info-request.refusal";
import { blockerTexts } from "./merge-blockers.format";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import { withNewHotel, withOverride, withVerify } from "./merge-review.model";
import { warningTexts } from "./merge-warnings.format";

const COPY = MERGE_REVIEW_COPY;

export interface MergeApplyProps {
  readonly preview: HotelMergePreview;
  readonly reference: string;
  /** The destination the request proposed, the new hotel's until the reviewer picks another. */
  readonly proposedDestinationId: string | null;
  readonly saving: boolean;
  readonly onDraft: (next: HotelReviewDraft) => void;
  readonly onMerged: (summary: HotelMergeSummary) => void;
  /**
   * The merge was refused since something moved. `isHotel`: the hotel itself changed under the review,
   * so what moved is to be decided again; otherwise the review has only to be read again.
   */
  readonly onStale: (isHotel: boolean) => void;
}

/** What still blocks Apply, then what deserves a second look, each named after its line. */
function MergeNotes({ preview }: { readonly preview: HotelMergePreview }) {
  return (
    <Stack gap={3}>
      {preview.blockers.length > 0 ? (
        <Callout kind="warning" title={COPY.blockersTitle} testID="merge-blockers">
          {blockerTexts(preview).join("\n")}
        </Callout>
      ) : null}
      {preview.warnings.length > 0 ? (
        <Callout kind="info" title={COPY.warningsTitle} testID="merge-warnings">
          {warningTexts(preview).join("\n")}
        </Callout>
      ) : null}
    </Stack>
  );
}

/** The field groups the merge records as verified by the form, dated to the submission. */
function VerifyGroups({ preview, saving, onDraft }: MergeApplyProps) {
  return (
    <Stack gap={2} testID="merge-verify">
      <Text variant="label">{COPY.verifyTitle}</Text>
      <Text variant="caption" tone="muted">
        {COPY.verifyHelp}
      </Text>
      {HOTEL_MERGE_VERIFY_GROUPS.map((group) => (
        <Checkbox
          key={group}
          label={HOTEL_MERGE_VERIFY_LABELS[group]}
          checked={preview.draft.verify.includes(group)}
          onCheckedChange={(checked) => onDraft(withVerify(preview.draft, group, checked))}
          disabled={saving}
        />
      ))}
    </Stack>
  );
}

/** A text the draft keeps, typed freely and saved when the field is left. */
function DraftText(props: {
  readonly label: string;
  readonly helpText: string;
  readonly stored: string;
  readonly disabled: boolean;
  readonly onSave: (text: string) => void;
  readonly testID: string;
  readonly multiline?: boolean;
}) {
  const [text, setText] = useState(props.stored);
  const leave = (): void => {
    if (text.trim() !== props.stored.trim()) props.onSave(text);
  };
  return (
    <Input
      label={props.label}
      helpText={props.helpText}
      value={text}
      onChangeText={setText}
      onBlur={leave}
      disabled={props.disabled}
      multiline={props.multiline}
      testID={props.testID}
    />
  );
}

/** A new hotel's place: an existing destination and a free web address, both checked again at Apply. */
function NewHotelFields({ preview, proposedDestinationId, saving, onDraft }: MergeApplyProps) {
  const destinations = useStaffDestinations();
  const chosen = preview.draft.newHotel?.destinationId ?? proposedDestinationId;
  return (
    <Stack gap={3} testID="merge-new-hotel">
      <Text variant="label">{COPY.newHotelTitle}</Text>
      <Select
        label={COPY.destinationLabel}
        value={chosen}
        options={(destinations.data ?? []).map((entry) => ({ value: entry.id, label: entry.name }))}
        onChange={(destinationId) => onDraft(withNewHotel(preview.draft, { destinationId }))}
        disabled={saving}
        searchable
        testID="merge-destination"
      />
      <DraftText
        label={COPY.slugLabel}
        helpText={COPY.slugHelp}
        stored={preview.draft.newHotel?.slug ?? ""}
        disabled={saving}
        onSave={(slug) => onDraft(withNewHotel(preview.draft, { slug: slug.trim() || null }))}
        testID="merge-slug"
      />
    </Stack>
  );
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
function useApply(props: MergeApplyProps, close: () => void) {
  const { preview, reference, onMerged, onStale } = props;
  const toast = useToast();
  const merge = useMergeHotelInfoRequest();
  const run = (): void => {
    if (merge.isPending) return;
    const body = { planHash: preview.planHash, seen: preview.seen };
    merge.mutate(
      { requestId: preview.requestId, body },
      {
        onSuccess: (summary) => {
          close();
          toast.show({ title: COPY.merged(reference), tone: "success" });
          onMerged(summary);
        },
        onError: (refused) => {
          close();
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

/** Apply: the gold primary, a ConfirmSheet, then the merge on the plan and what the review saw. */
function ApplyButton(props: MergeApplyProps) {
  const { preview, saving } = props;
  const [isConfirming, setConfirming] = useState(false);
  const apply = useApply(props, () => setConfirming(false));
  const words = applyWords(preview);
  return (
    <>
      <Button
        variant="primary"
        icon="check"
        disabled={!preview.canMerge || saving}
        onPress={() => setConfirming(true)}
        testID="merge-apply"
      >
        {COPY.apply}
      </Button>
      <ConfirmSheet
        open={isConfirming}
        onClose={() => setConfirming(false)}
        title={words.title}
        description={words.description}
        confirmLabel={COPY.apply}
        loading={apply.pending}
        onConfirm={apply.run}
        testID="merge-apply-confirm"
      />
    </>
  );
}

/**
 * The end of the merge review (plan §4.6): what blocks Apply and what to check, the groups to record as
 * verified, the override reason when the hotel said No to 7.5 and the hotel is live, a new hotel's
 * destination and web address, and Apply behind its ConfirmSheet ("These changes are visible to clients
 * at once" for a live hotel). Apply stays disabled until nothing blocks it.
 *
 *   <MergeApply preview={preview} reference={request.reference} … />
 */
export function MergeApply(props: MergeApplyProps) {
  const { preview, saving, onDraft } = props;
  const needsReason = preview.photoPermission !== "yes" && preview.hotelStatus === "active";
  return (
    <Panel title={COPY.finishTitle} testID="merge-apply-panel">
      <MergeNotes preview={preview} />
      <VerifyGroups {...props} />
      {needsReason ? (
        <DraftText
          label={COPY.overrideLabel}
          helpText={COPY.overrideHelp}
          stored={preview.draft.overrideReason ?? ""}
          disabled={saving}
          onSave={(reason) => onDraft(withOverride(preview.draft, reason))}
          multiline
          testID="merge-override"
        />
      ) : null}
      {preview.hotelId === null ? <NewHotelFields {...props} /> : null}
      <ApplyButton {...props} />
    </Panel>
  );
}
