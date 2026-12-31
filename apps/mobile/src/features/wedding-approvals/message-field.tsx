import { fileSizeText } from "@ampm/core";
import { Button, Row, Stack, Text, useUnsavedField, type PickedFile } from "@ampm/ui";

import { FieldAlert } from "@/features/hotels-admin/field-alert";

export interface MessageFieldProps {
  readonly file: PickedFile | null;
  readonly errorText: string | undefined;
  readonly onChoose: () => void;
}

/** The message or letter that shows what they said: its name and size, and the way to pick or change it. */
export function MessageField({ file, errorText, onChoose }: MessageFieldProps) {
  const choose = useUnsavedField(file?.name, onChoose);
  return (
    <Stack gap={2}>
      <Text variant="label" tone="primary" className="text-md">
        Their message
      </Text>
      <Row gap={3} align="center" justify="between">
        <Text tone={file ? "primary" : "muted"} numberOfLines={1} className="flex-1">
          {file ? `${file.name}, ${fileSizeText(file.sizeBytes)}` : "A photo or a PDF of it"}
        </Text>
        <Button
          variant="secondary"
          size="sm"
          icon="paperclip"
          accessibilityLabel={file ? "Change their message" : "Attach their message"}
          onPress={choose}
          testID="answer-file"
        >
          {file ? "Change" : "Attach"}
        </Button>
      </Row>
      <Text variant="bodySmall" tone="muted">
        Only the team can open it.
      </Text>
      {errorText ? <FieldAlert text={errorText} testID="answer-file-error" /> : null}
    </Stack>
  );
}
