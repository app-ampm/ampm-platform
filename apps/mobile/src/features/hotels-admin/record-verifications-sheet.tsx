import { useEffect, useState } from "react";

import { useRecordVerifications } from "@ampm/api-client";
import {
  failureWords,
  type HotelVerificationFieldGroup,
  type VerificationQueueItem,
} from "@ampm/core";
import { Button, Checkbox, Input, Row, Sheet, Stack, Text, useToast } from "@ampm/ui";

import { VERIFICATION_SOURCES, verificationSourceLabel } from "./hotels-admin.format";
import { FieldAlert } from "./field-alert";
import { MediaOptionPicker } from "./media-option-picker";
import {
  buildRecordVerifications,
  emptyRecordDraft,
  recordedTitle,
  toggleGroup,
  type RecordVerificationsDraft,
} from "./record-verifications.form";
import { FIELD_GROUP_LABELS, FIELD_GROUPS, queueDueLabel } from "./verification-queue.format";

/** The hotel the sheet records for, with the group its row was tapped on. */
export interface RecordTarget {
  readonly hotelId: string;
  readonly hotelName: string;
  readonly group: HotelVerificationFieldGroup;
}

export interface RecordVerificationsSheetProps {
  /** Null while the sheet is closed. */
  readonly target: RecordTarget | null;
  /** The hotel's rows on the queue, by group, to say which are old or soon will be. */
  readonly queued: ReadonlyMap<HotelVerificationFieldGroup, VerificationQueueItem>;
  readonly onClose: () => void;
  readonly onOpenHotel: (hotelId: string) => void;
}

function GroupChecklist({
  draft,
  queued,
  onToggle,
}: {
  readonly draft: RecordVerificationsDraft;
  readonly queued: RecordVerificationsSheetProps["queued"];
  readonly onToggle: (group: HotelVerificationFieldGroup) => void;
}) {
  return (
    <Stack gap={3} testID="record-groups">
      <Text variant="label">What did you check?</Text>
      {FIELD_GROUPS.map((group) => {
        const row = queued.get(group);
        return (
          <Checkbox
            key={group}
            label={FIELD_GROUP_LABELS[group]}
            description={row ? queueDueLabel(row) : undefined}
            checked={draft.groups.includes(group)}
            onCheckedChange={() => onToggle(group)}
            testID={`record-group-${group}`}
          />
        );
      })}
    </Stack>
  );
}

function useRecordSheet(target: RecordTarget | null, onClose: () => void) {
  const toast = useToast();
  const record = useRecordVerifications(target?.hotelId ?? "");
  const [draft, setDraft] = useState<RecordVerificationsDraft>(emptyRecordDraft([]));
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (target) setDraft(emptyRecordDraft([target.group]));
    setError(null);
  }, [target]);
  const submit = (): void => {
    if (record.isPending) return;
    const built = buildRecordVerifications(draft);
    if ("error" in built) return setError(built.error);
    record.mutate(built.body, {
      onSuccess: (result) => {
        toast.show({ title: recordedTitle(result.items.length), tone: "success" });
        onClose();
      },
      onError: (failure) => setError(failureWords(failure, "Could not mark it as checked")),
    });
  };
  return { draft, setDraft, error, submit, pending: record.isPending };
}

type RecordForm = ReturnType<typeof useRecordSheet>;

function RecordFooter({
  form,
  onOpenHotel,
}: {
  readonly form: RecordForm;
  readonly onOpenHotel: () => void;
}) {
  return (
    <Stack gap={3}>
      {/* Here and not in the form: a phone shows only some of that, and this has to be read. */}
      {form.error ? <FieldAlert text={form.error} testID="record-error" /> : null}
      <Row gap={3} justify="end" wrap>
        <Button variant="secondary" onPress={onOpenHotel} testID="record-open-hotel">
          Open the hotel
        </Button>
        <Button loading={form.pending} onPress={form.submit} testID="record-submit">
          Mark as checked
        </Button>
      </Row>
    </Stack>
  );
}

function RecordFields({
  form,
  queued,
}: {
  readonly form: RecordForm;
  readonly queued: RecordVerificationsSheetProps["queued"];
}) {
  return (
    <Stack gap={4}>
      <GroupChecklist
        draft={form.draft}
        queued={queued}
        onToggle={(group) => form.setDraft((prev) => toggleGroup(prev, group))}
      />
      <MediaOptionPicker
        label="How did you check?"
        value={form.draft.source}
        options={VERIFICATION_SOURCES}
        optionLabel={verificationSourceLabel}
        onChange={(source) => form.setDraft((prev) => ({ ...prev, source }))}
        testID="record-source"
      />
      <Input
        label="Notes"
        value={form.draft.notes}
        onChangeText={(notes) => form.setDraft((prev) => ({ ...prev, notes }))}
        multiline
        helpText="Optional. The team can read it beside the check."
        testID="record-notes"
      />
    </Stack>
  );
}

/**
 * Record what was checked at one hotel (TW-24): tick each field group, say how, and add a note; every
 * group lands as its own verification, dated today, or none does. The tapped row's group starts ticked.
 */
export function RecordVerificationsSheet(props: RecordVerificationsSheetProps) {
  const { target, queued, onClose, onOpenHotel } = props;
  const form = useRecordSheet(target, onClose);
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={target ? `Check ${target.hotelName}` : "Check a hotel"}
      testID="record-verifications"
      footer={
        <RecordFooter form={form} onOpenHotel={() => target && onOpenHotel(target.hotelId)} />
      }
    >
      <RecordFields form={form} queued={queued} />
    </Sheet>
  );
}
