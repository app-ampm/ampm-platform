import { documentTypeLabel, WEDDING_FILE_TITLE_MAX, type WeddingFileType } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { documentTypeTakes } from "@/features/hotels-admin/hotel-documents.format";
import { MediaOptionPicker } from "@/features/hotels-admin/media-option-picker";
import { useAtOpening } from "@/features/weddings/use-at-opening";

import { ChosenFile } from "./chosen-file";
import { useSendFile, type SendFileForm, type SendFileTarget } from "./use-send-file";

export interface SendFileSheetProps<T extends WeddingFileType, Answer> extends SendFileTarget<
  T,
  Answer
> {
  readonly title: string;
  readonly submitLabel: string;
  /** Who will be able to open it, or what not to send. */
  readonly note: string;
}

interface FieldsProps<T extends WeddingFileType> {
  readonly form: SendFileForm<T>;
  readonly types: readonly T[];
}

/** What it is, unless it follows another; the file; and what to call it. */
function Fields<T extends WeddingFileType>({ form, types }: FieldsProps<T>) {
  const { draft, patch, errors, labels } = form;
  return (
    <>
      {form.follows ? null : (
        <MediaOptionPicker
          label={labels.type}
          required
          value={draft.type}
          options={types}
          optionLabel={documentTypeLabel}
          onChange={(type) => patch({ type })}
          errorText={errors.type}
          testID="send-file-type"
        />
      )}
      <ChosenFile
        label={labels.file}
        file={draft.file}
        takes={draft.type && documentTypeTakes(draft.type)}
        errorText={errors.file}
        onChoose={form.choose}
        testID="send-file"
      />
      <Input
        label={labels.title}
        required
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        placeholder="e.g. Seating for the Sangeet"
        errorText={errors.title}
        maxLength={WEDDING_FILE_TITLE_MAX}
        ref={form.fieldRef("title")}
        testID="send-file-title"
      />
    </>
  );
}

/**
 * Keep a file with a wedding, or a newer copy of one: what it is, the file, and what to call it. The team and the
 * family send theirs through it (TW-44, CP-38, D-339).
 *
 *   <SendFileSheet title="Add a file" submitLabel="Add it" note="Only the team opens it until you share it."
 *     types={types} follows={null} send={add} said={(title) => `${title} is here`} isOpen={isOpen} onClose={close} />
 */
export function SendFileSheet<T extends WeddingFileType, Answer>({
  title,
  submitLabel,
  note,
  ...target
}: SendFileSheetProps<T, Answer>) {
  const { isOpen, onClose, types } = target;
  const form = useSendFile(target);
  // Closing, it keeps the words it was opened with.
  const shown = useAtOpening(isOpen, { title, submitLabel, note });
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={shown.title}
      // One on its way goes on without the sheet, and says how it went in a toast.
      asksBeforeClosing={!form.isPending}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="send-file-submit">
          {shown.submitLabel}
        </Button>
      }
      testID="send-file"
    >
      <Stack gap={4}>
        <Fields form={form} types={types} />
        <Text tone="muted">{shown.note}</Text>
      </Stack>
    </Sheet>
  );
}
