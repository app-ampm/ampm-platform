import { Button, Row, Stack, Text, useUnsavedField, type PickedFile } from "@ampm/ui";

export interface FilePickerRowProps {
  readonly picked: PickedFile | null;
  /** The chosen file in words: "stage.jpg, a photo", or "No file chosen". */
  readonly label: string;
  readonly onChoose: () => void;
  readonly testID: string;
}

/**
 * The chosen file of a sheet that adds one, with the button to pick it or to pick another.
 *
 *   <FilePickerRow picked={picked} label={picked?.name ?? "No file chosen"} onChoose={choose} testID="media-add" />
 */
export function FilePickerRow({ picked, label, onChoose, testID }: FilePickerRowProps) {
  const choose = useUnsavedField(picked, onChoose);
  return (
    <Stack gap={2}>
      <Text variant="label" tone="muted">
        File
      </Text>
      <Row gap={3} align="center" justify="between">
        <Text
          variant="body"
          tone={picked ? "primary" : "muted"}
          numberOfLines={1}
          className="flex-1"
          testID={`${testID}-filename`}
        >
          {label}
        </Text>
        <Button
          variant="secondary"
          size="sm"
          icon="upload"
          accessibilityLabel={picked ? "Change the chosen file" : "Choose a file"}
          onPress={choose}
          testID={`${testID}-choose`}
        >
          {picked ? "Change" : "Choose a file"}
        </Button>
      </Row>
    </Stack>
  );
}
