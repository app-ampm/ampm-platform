import { useState } from "react";

import { useKeepLonger } from "@ampm/api-client";
import { RETENTION_REASON_MAX, type RetentionKind } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { MediaOptionPicker } from "@/features/hotels-admin/media-option-picker";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  KEEP_SPAN_DAYS,
  KEEP_SPAN_WORDS,
  KEEP_SPANS,
  keptWords,
  type KeepSpan,
} from "./proposals.format";

interface KeepLongerFormProps {
  readonly kind: RetentionKind;
  readonly ids: readonly string[];
  /** Once they are kept: the sheet is to close, and nothing is ticked any more. */
  readonly onKept: () => void;
}

/** For how long and why, each asked for once "Keep" is pressed without it. */
function useKeeping({ ids, onKept }: KeepLongerFormProps) {
  const keep = useKeepLonger();
  const send = useSheetChange(onKept);
  const [span, setSpan] = useState<KeepSpan | null>(null);
  const [reason, setReason] = useState("");
  const [isTried, setTried] = useState(false);
  const why = textOrNull(withoutNul(reason));
  const submit = (): void => {
    if (keep.isPending) return;
    setTried(true);
    if (span === null || why === null) return;
    const body = { ids: [...ids], days: KEEP_SPAN_DAYS[span], reason: why };
    send(keep, body, ({ items }) => keptWords(items));
  };
  return {
    ...{ span, setSpan, reason, setReason, submit, isSaving: keep.isPending },
    spanError: isTried && span === null ? "Choose how long" : undefined,
    reasonError: isTried && why === null ? "Say why they stay" : undefined,
  };
}

function KeepLongerForm(props: KeepLongerFormProps) {
  const it = useKeeping(props);
  return (
    <Stack gap={4}>
      {props.kind === "leads" ? null : (
        <Text tone="muted">
          We told the guests these would be gone by then. Keep them only when you have to.
        </Text>
      )}
      <MediaOptionPicker
        label="How much longer"
        required
        value={it.span}
        options={KEEP_SPANS}
        optionLabel={(span) => KEEP_SPAN_WORDS[span]}
        onChange={it.setSpan}
        errorText={it.spanError}
        testID="retention-span"
      />
      <Input
        label="Why they stay"
        required
        multiline
        value={it.reason}
        onChangeText={it.setReason}
        placeholder="e.g. The hotel’s bill is still open"
        helpText="It is kept in the history, so leave out any names."
        errorText={it.reasonError}
        maxLength={RETENTION_REASON_MAX}
        testID="retention-reason"
      />
      <Button fullWidth loading={it.isSaving} onPress={it.submit} testID="retention-keep">
        Keep them longer
      </Button>
    </Stack>
  );
}

export interface KeepLongerSheetProps extends KeepLongerFormProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/**
 * Keep what was proposed so many days more, for a reason (AC-27.3, D-395). AMPM asks again after that day.
 *
 *   <KeepLongerSheet kind="guests" ids={choice.live} isOpen={isKeeping} onClose={back} onKept={done} />
 */
export function KeepLongerSheet({ isOpen, onClose, ...form }: KeepLongerSheetProps) {
  const { length: count } = form.ids;
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={count === 1 ? "Keep this one longer" : `Keep these ${count} longer`}
      testID="retention-keep-sheet"
    >
      <KeepLongerForm {...form} />
    </Sheet>
  );
}
