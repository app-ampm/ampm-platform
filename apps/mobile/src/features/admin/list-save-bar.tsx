import { Button, Row } from "@ampm/ui";

export interface ListSaveBarProps {
  readonly saveLabel: string;
  readonly isChanged: boolean;
  readonly isSaving: boolean;
  readonly onAdd: () => void;
  readonly onSave: () => void;
  readonly onReset: () => void;
  readonly addID: string;
  /** "<testID>-save" and "<testID>-discard". */
  readonly testID: string;
}

/**
 * Under a list kept in an order: add a line, and save what changed; nothing is kept until it is saved.
 *
 *   <ListSaveBar saveLabel="Save the questions" isChanged={dirty} … />
 */
export function ListSaveBar(props: ListSaveBarProps) {
  const { saveLabel, isChanged, isSaving, onAdd, onSave, onReset, addID, testID } = props;
  return (
    <Row gap={2.5} wrap className="pt-1">
      <Button variant="secondary" size="sm" icon="plus" onPress={onAdd} testID={addID}>
        Add
      </Button>
      <Button
        variant="ink"
        size="sm"
        disabled={!isChanged}
        loading={isSaving}
        onPress={onSave}
        testID={`${testID}-save`}
      >
        {saveLabel}
      </Button>
      {isChanged ? (
        <Button variant="link" size="sm" onPress={onReset} testID={`${testID}-discard`}>
          Put them back as they were
        </Button>
      ) : null}
    </Row>
  );
}
