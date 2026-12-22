import { Button, Row, Text, useLayoutAt } from "@ampm/ui";

export interface HotelProfileSaveBarProps {
  readonly isNew: boolean;
  readonly isChanged: boolean;
  readonly isSaving: boolean;
  readonly onSave: () => void;
}

/** Where the form stands, for a hotel already saved: a new one says what it needs at the top. */
function savedLine({ isNew, isChanged }: HotelProfileSaveBarProps): string | null {
  if (isChanged) return "Not saved yet";
  return isNew ? null : "Nothing changed yet";
}

/**
 * The hotel form's foot, in reach however far down the page someone is: the one gold button, across a
 * phone, and from a tablet up at the right of a line that says whether anything waits to be saved.
 *
 *   <Screen footer={<HotelProfileSaveBar isNew={false} isChanged={form.isChanged} … />}>
 */
export function HotelProfileSaveBar(props: HotelProfileSaveBarProps) {
  const { isNew, isSaving, onSave } = props;
  const isWide = useLayoutAt("md");
  return (
    <Row justify="between" align="center" gap={4} className="w-full">
      {isWide ? (
        <Text variant="bodySmall" tone="muted" className="flex-1" testID="hotel-form-status">
          {savedLine(props)}
        </Text>
      ) : null}
      <Button
        size="lg"
        loading={isSaving}
        onPress={onSave}
        className={isWide ? "min-w-36" : "flex-1"}
        testID="hotel-profile-submit"
      >
        {isNew ? "Add hotel" : "Save"}
      </Button>
    </Row>
  );
}
