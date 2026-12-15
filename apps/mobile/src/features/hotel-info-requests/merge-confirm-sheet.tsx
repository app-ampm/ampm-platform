import { useState } from "react";

import { useConfirmHotelContactChannel } from "@ampm/api-client";
import {
  hotelChannelConfirmMethod,
  type HotelChannelConfirmMethod,
  type HotelMergeItem,
} from "@ampm/core";
import { ConfirmSheet, Input, SegmentedControl, Stack, Text, useToast } from "@ampm/ui";

import { refusalOf } from "./info-request.refusal";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import { contactRowRef, mergeItemTitle, mergeValueText } from "./merge-review.model";
import { useResetOnOpen } from "./use-reset-on-open";

const COPY = MERGE_REVIEW_COPY.confirm;

export interface MergeConfirmSheetProps {
  readonly requestId: string;
  /** The contact whose call is being recorded; the sheet is closed while it is null. */
  readonly item: HotelMergeItem | null;
  readonly onClose: () => void;
}

/** The sheet's state: the method and note, reset on each open, and the recording call. */
function useRecordCall(requestId: string, item: HotelMergeItem | null, onClose: () => void) {
  const toast = useToast();
  const confirmChannel = useConfirmHotelContactChannel();
  const [method, setMethod] = useState<HotelChannelConfirmMethod>("called_switchboard");
  const [note, setNote] = useState("");
  useResetOnOpen(item !== null, () => {
    setMethod("called_switchboard");
    setNote("");
  });
  const confirm = (): void => {
    if (item === null || confirmChannel.isPending) return;
    const body = {
      valueHash: item.valueHash,
      method,
      note: note.trim() === "" ? null : note.trim(),
    };
    confirmChannel.mutate(
      { requestId, rowRef: contactRowRef(item), body },
      {
        onSuccess: onClose,
        onError: (refused) =>
          toast.show({ title: refusalOf(refused, COPY.failed).message, tone: "danger" }),
      },
    );
  };
  const choose = (value: string): void => {
    const parsed = hotelChannelConfirmMethod.safeParse(value);
    if (parsed.success) setMethod(parsed.data);
  };
  return { method, choose, note, setNote, confirm, pending: confirmChannel.isPending };
}

/**
 * Record how a contact's changed phone, email or primary status was checked by telephone before Apply
 * (plan §4.6 "Contacts on an existing hotel are identity decisions"): a call to the contact or to the
 * switchboard on a number AMPM already holds, with an optional note. It is bound to the value shown, so
 * a later change of the hotel's answer needs a new call.
 *
 *   <MergeConfirmSheet requestId={request.id} item={confirming} onClose={stopConfirming} />
 */
export function MergeConfirmSheet({ requestId, item, onClose }: MergeConfirmSheetProps) {
  const state = useRecordCall(requestId, item, onClose);
  return (
    <ConfirmSheet
      open={item !== null}
      onClose={onClose}
      title={COPY.title}
      description={COPY.intro}
      confirmLabel={COPY.save}
      loading={state.pending}
      onConfirm={state.confirm}
      testID="merge-confirm"
    >
      <Stack gap={4}>
        {item ? (
          <Text variant="bodySmall" tone="body">
            {`${mergeItemTitle(item)}: ${mergeValueText(item.incoming)}`}
          </Text>
        ) : null}
        <SegmentedControl
          accessibilityLabel={COPY.methodLabel}
          options={hotelChannelConfirmMethod.options.map((value) => ({
            value,
            label: COPY.methods[value],
          }))}
          value={state.method}
          onChange={state.choose}
          testID="merge-confirm-method"
        />
        <Input
          label={COPY.noteLabel}
          value={state.note}
          onChangeText={state.setNote}
          multiline
          testID="merge-confirm-note"
        />
      </Stack>
    </ConfirmSheet>
  );
}
