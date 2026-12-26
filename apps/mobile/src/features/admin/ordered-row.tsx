import { View } from "react-native";

import { Button, cn, Row, Text } from "@ampm/ui";

/** What a row can do; a move that is not there is dimmed. */
export interface OrderedRowActions {
  readonly onEdit: () => void;
  readonly onUp: (() => void) | undefined;
  readonly onDown: (() => void) | undefined;
  readonly onRemove: (() => void) | undefined;
}

export interface OrderedRowProps {
  readonly title: string;
  /** A quieter line under it. */
  readonly detail: string;
  /** Its place in the list, from 1. */
  readonly position: number;
  /** Absent for a reader who may not change the list. */
  readonly actions: OrderedRowActions | undefined;
  /** Before the buttons' ids: "question" gives "question-up". */
  readonly buttonsID: string;
  readonly testID: string;
}

function RowActions({
  actions,
  title,
  buttonsID,
}: Pick<OrderedRowProps, "title" | "buttonsID"> & { readonly actions: OrderedRowActions }) {
  const buttons = [
    { icon: "chevron-up", spoken: "Move up", onPress: actions.onUp, id: "up" },
    { icon: "chevron-down", spoken: "Move down", onPress: actions.onDown, id: "down" },
    { icon: "edit", spoken: "Change", onPress: actions.onEdit, id: "edit" },
    { icon: "trash", spoken: "Remove", onPress: actions.onRemove, id: "remove" },
  ] as const;
  return (
    <Row gap={1}>
      {buttons.map((button) => (
        <Button
          key={button.id}
          variant="ghost"
          size="sm"
          icon={button.icon}
          disabled={button.onPress === undefined}
          accessibilityLabel={`${button.spoken}: ${title}`}
          onPress={button.onPress}
          testID={`${buttonsID}-${button.id}`}
        />
      ))}
    </Row>
  );
}

/**
 * One line of a list kept in an order, in its working copy: its number, its words and its moves, which sit under it on
 * a phone so the words keep the row's width.
 *
 *   <OrderedRow title={question.label} detail="Yes or no" position={1} actions={actions} buttonsID="question" testID="…" />
 */
export function OrderedRow(props: OrderedRowProps) {
  const { title, detail, position, actions, buttonsID, testID } = props;
  return (
    <View
      role="listitem"
      className={cn(
        "gap-1 py-3 md:flex-row md:items-center md:gap-4",
        position > 1 && "border-t border-subtle",
      )}
      testID={testID}
    >
      <View className="min-w-0 gap-0.5 md:flex-1">
        <Text weight="bold">{`${position}. ${title}`}</Text>
        <Text tone="muted" className="text-md">
          {detail}
        </Text>
      </View>
      {actions ? <RowActions actions={actions} title={title} buttonsID={buttonsID} /> : null}
    </View>
  );
}
