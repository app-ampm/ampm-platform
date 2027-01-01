import { ListItem, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

export interface ChoiceRow {
  readonly id: string;
  readonly name: string;
  /** How much uses it, or what it means: "12 leads", "Paid for on top of the plan". */
  readonly detail?: string | undefined;
  /** Nobody can pick it any more; what has it keeps it. */
  readonly isRetired: boolean;
  /** What a screen reader hears for the row. */
  readonly spoken: string;
  readonly testID: string;
}

export interface ChoiceRowsProps {
  readonly rows: readonly ChoiceRow[];
  /** Opens one to change it; left out for a reader who can't. */
  readonly onOpen?: ((id: string) => void) | undefined;
}

const NO_LONGER = "No longer offered";

/**
 * The choices of one list people pick from (ALists): each with how much uses it, and the way to change it.
 *
 *   <ChoiceRows rows={sources.map(toRow)} onOpen={canEdit ? open : undefined} />
 */
export function ChoiceRows({ rows, onOpen }: ChoiceRowsProps) {
  return (
    <RowList>
      {rows.map(({ id, name, detail, isRetired, spoken, testID }) => (
        <ListItem
          key={id}
          tone="plain"
          title={name}
          titleLines={2}
          subtitle={[detail, isRetired ? NO_LONGER : undefined].filter(Boolean).join(". ")}
          trailing={
            onOpen ? (
              <Text tone="primary" className="text-md underline">
                Change
              </Text>
            ) : undefined
          }
          onPress={onOpen ? () => onOpen(id) : undefined}
          accessibilityLabel={spoken}
          testID={testID}
        />
      ))}
    </RowList>
  );
}
