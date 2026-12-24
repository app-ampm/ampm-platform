import { Button, Row, Text, useLayoutAt } from "@ampm/ui";

export interface FormSaveBarProps {
  /** The one button's words: "Save", "Add hotel". */
  readonly label: string;
  /** Where the form stands, from a tablet up: "Not saved yet". */
  readonly status: string | null;
  readonly isSaving: boolean;
  readonly onSave: () => void;
  readonly statusTestID?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * The foot of a form that is a page of its own, in reach however far down it someone is: the one gold
 * button, across a phone, and from a tablet up at the right of a line that says where the form stands.
 *
 *   <Screen footer={<FormSaveBar label="Save" status="Not saved yet" isSaving={false} onSave={save} />}>
 */
export function FormSaveBar({
  label,
  status,
  isSaving,
  onSave,
  statusTestID,
  testID,
}: FormSaveBarProps) {
  const isWide = useLayoutAt("md");
  return (
    <Row justify="between" align="center" gap={4} className="w-full">
      {isWide ? (
        <Text variant="bodySmall" tone="muted" className="flex-1" testID={statusTestID}>
          {status}
        </Text>
      ) : null}
      <Button
        size="lg"
        loading={isSaving}
        onPress={onSave}
        className={isWide ? "min-w-36" : "flex-1"}
        testID={testID}
      >
        {label}
      </Button>
    </Row>
  );
}
