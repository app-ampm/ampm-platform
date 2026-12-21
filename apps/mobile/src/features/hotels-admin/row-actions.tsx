import { Button, Row } from "@ampm/ui";

export interface RowActionsProps {
  /** Each names the row for a screen reader: "Edit Darbar Hall", "Retire Darbar Hall". */
  readonly editLabel: string;
  readonly deleteLabel: string;
  /** Left out for a role that may not change the row; with neither there is nothing to show. */
  readonly onEdit?: (() => void) | undefined;
  readonly onDelete?: (() => void) | undefined;
  readonly testID: string;
}

/**
 * A row's edit and remove at its end, as two quiet round buttons.
 *
 *   <RowActions editLabel="Edit Darbar Hall" deleteLabel="Retire Darbar Hall" onEdit={edit}
 *     onDelete={retire} testID={`venue-${venue.id}`} />
 */
export function RowActions({ editLabel, deleteLabel, onEdit, onDelete, testID }: RowActionsProps) {
  if (!onEdit && !onDelete) return null;
  return (
    <Row className="shrink-0">
      {onEdit ? (
        <Button
          variant="ghost"
          size="sm"
          icon="edit"
          accessibilityLabel={editLabel}
          onPress={onEdit}
          testID={`${testID}-edit`}
        />
      ) : null}
      {onDelete ? (
        <Button
          variant="ghost"
          size="sm"
          icon="trash"
          accessibilityLabel={deleteLabel}
          onPress={onDelete}
          testID={`${testID}-delete`}
        />
      ) : null}
    </Row>
  );
}
