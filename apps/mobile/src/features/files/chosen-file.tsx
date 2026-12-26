import { fileSizeText } from "@ampm/core";
import { Button, Row, Stack, Text, useUnsavedField, type PickedFile } from "@ampm/ui";

import { FieldAlert } from "@/features/hotels-admin/field-alert";

export interface ChosenFileProps {
  readonly label: string;
  readonly file: PickedFile | null;
  /** What it may be, until one is chosen. */
  readonly takes: string | null;
  readonly errorText: string | undefined;
  readonly onChoose: () => void;
  /** Of its parts: `…-name`, `…-choose`, `…-error`. */
  readonly testID: string;
}

/**
 * A file on its way: its name and size, the button that picks one, and what is wrong with it.
 *
 *   <ChosenFile label="The file" file={draft.file} takes="PDF up to 20 MB" errorText={errors.file} onChoose={choose} testID="send-file" />
 */
export function ChosenFile({ label, file, takes, errorText, onChoose, testID }: ChosenFileProps) {
  const choose = useUnsavedField(file, onChoose);
  return (
    <Stack gap={2}>
      <Text variant="label">{label}</Text>
      <Row gap={3} justify="between">
        <Text
          tone={file ? "primary" : "muted"}
          numberOfLines={2}
          className="min-w-0 flex-1"
          testID={`${testID}-name`}
        >
          {file ? `${file.name}, ${fileSizeText(file.sizeBytes)}` : (takes ?? "No file chosen")}
        </Text>
        <Button
          variant="secondary"
          size="sm"
          icon="paperclip"
          onPress={choose}
          accessibilityLabel={file ? "Choose another file" : "Choose a file"}
          testID={`${testID}-choose`}
        >
          {file ? "Change" : "Choose a file"}
        </Button>
      </Row>
      {errorText ? <FieldAlert text={errorText} testID={`${testID}-error`} /> : null}
    </Stack>
  );
}
