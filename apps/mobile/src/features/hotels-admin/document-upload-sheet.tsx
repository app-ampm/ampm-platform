import {
  documentTypeLabel,
  HOTEL_DOCUMENT_TYPES,
  type HotelDocumentType,
  type HotelDocumentView,
} from "@ampm/core";
import { Button, Input, Row, Sheet, Stack, Text, useUnsavedField, type PickedFile } from "@ampm/ui";

import { FieldAlert } from "./field-alert";
import { titleHint } from "./document-upload.form";
import { documentSizeText, documentTypeTakes } from "./hotel-documents.format";
import { MediaOptionPicker } from "./media-option-picker";
import { useDocumentUploadForm } from "./use-document-upload-form";

/** What a new document is, and under it what that type takes. */
function TypeField({
  value,
  onChange,
  errorText,
}: {
  readonly value: HotelDocumentType | null;
  readonly onChange: (type: HotelDocumentType) => void;
  readonly errorText: string | undefined;
}) {
  return (
    <Stack gap={2}>
      <MediaOptionPicker
        label="What it is"
        required
        value={value}
        options={HOTEL_DOCUMENT_TYPES}
        optionLabel={documentTypeLabel}
        onChange={onChange}
        errorText={errorText}
        testID="document-upload-type"
      />
      {value ? (
        <Text variant="bodySmall" tone="muted" testID="document-upload-takes">
          {`Takes ${documentTypeTakes(value)}.`}
        </Text>
      ) : null}
    </Stack>
  );
}

/** A new version keeps its document's type: said, not offered. */
function KeptTypeNote({ type }: { readonly type: HotelDocumentType }) {
  return (
    <Stack gap={1} testID="document-upload-kept-type">
      <Text variant="label" tone="muted">
        What it is
      </Text>
      <Text variant="body">{documentTypeLabel(type)}</Text>
      <Text variant="bodySmall" tone="muted">
        {`A new version keeps its type. Takes ${documentTypeTakes(type)}.`}
      </Text>
    </Stack>
  );
}

/** The picked file's name and size with a button to pick or change it, then what is wrong with it. */
function FileField({
  file,
  errorText,
  onChoose,
}: {
  readonly file: PickedFile | null;
  readonly errorText: string | null | undefined;
  readonly onChoose: () => void;
}) {
  const choose = useUnsavedField(file, onChoose);
  return (
    <Stack gap={2}>
      <Text variant="label" tone="muted">
        File
      </Text>
      <Row gap={3} align="center" justify="between">
        <Text
          variant="body"
          tone={file ? "primary" : "muted"}
          numberOfLines={1}
          className="flex-1"
          testID="document-upload-filename"
        >
          {file ? `${file.name}, ${documentSizeText(file.sizeBytes)}` : "No file chosen"}
        </Text>
        <Button
          variant="secondary"
          size="sm"
          icon="paperclip"
          accessibilityLabel={file ? "Change the chosen file" : "Choose a file"}
          onPress={choose}
          testID="document-upload-choose"
        >
          {file ? "Change" : "Choose a file"}
        </Button>
      </Row>
      {errorText ? <FieldAlert text={errorText} testID="document-upload-error" /> : null}
    </Stack>
  );
}

export interface DocumentUploadSheetProps {
  readonly hotelId: string;
  readonly open: boolean;
  /** The document a new version replaces, or null for a new document. */
  readonly replacing: HotelDocumentView | null;
  readonly onClose: () => void;
}

/**
 * Upload a document to a hotel's library, or a new version of one (D-187 §6): what it is (a new version
 * keeps its type), an optional title (at most 120 characters; a new version starts from the current
 * title and keeps it when left blank, a new document takes its type's name), and the file, picked
 * from the kinds the type takes and checked against its limit before anything is sent. The API types
 * the bytes again: its refusal, a busy server or a full library shows under the file, the sheet kept
 * open; a new version whose document is gone or changed (404, 409) closes the sheet with the API's
 * message in a toast. Once the sheet has closed, the answer is a toast. Mount a fresh one for each
 * opening (a `key`), so an upload still in flight never touches the next.
 */
export function DocumentUploadSheet({
  hotelId,
  open,
  replacing,
  onClose,
}: DocumentUploadSheetProps) {
  const form = useDocumentUploadForm({ hotelId, replacing, open, onClose });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={replacing ? `Replace ${replacing.title}` : "Upload a file"}
      size="full"
      // An upload under way goes on without the sheet, and says how it went in a toast.
      asksBeforeClosing={!form.pending}
      testID="document-upload"
      footer={
        <Button
          fullWidth
          loading={form.pending}
          onPress={form.submit}
          testID="document-upload-submit"
        >
          {replacing ? "Upload the new version" : "Upload"}
        </Button>
      }
    >
      <UploadFields form={form} replacing={replacing} />
    </Sheet>
  );
}

/** What a blank title field shows: the title a blank one becomes. */
function titlePlaceholder(
  type: HotelDocumentType | null,
  replacing: HotelDocumentView | null,
): string {
  if (replacing) return replacing.title;
  return type ? documentTypeLabel(type) : "e.g. Banquet menu 2027";
}

/** The sheet's fields: the type (or the kept one), the title, then the file and what is wrong with it. */
function UploadFields({
  form,
  replacing,
}: {
  readonly form: ReturnType<typeof useDocumentUploadForm>;
  readonly replacing: HotelDocumentView | null;
}) {
  const { draft, errors, patch } = form;
  return (
    <Stack gap={4}>
      {replacing ? (
        <KeptTypeNote type={replacing.documentType} />
      ) : (
        <TypeField
          value={draft.type}
          onChange={(type) => patch({ type })}
          errorText={errors.type}
        />
      )}
      <Input
        label="Title"
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        placeholder={titlePlaceholder(draft.type, replacing)}
        helpText={titleHint(draft.type, replacing)}
        errorText={errors.title}
        testID="document-upload-title"
      />
      <FileField
        file={draft.file}
        errorText={form.refusal ?? errors.file}
        onChoose={() => void form.choose()}
      />
    </Stack>
  );
}
