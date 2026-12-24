import { Children, type ReactNode } from "react";
import { View } from "react-native";

export interface RowListProps {
  /** The rows, top to bottom. */
  readonly children: ReactNode;
}

/**
 * Rows under each other as one list. Each is an item of it whatever the row itself is, a link or plain words, so that a
 * screen reader says how many there are and which one it is on.
 *
 *   <RowList>{contracts.map((it) => <ListItem key={it.id} title={it.title} {...link(hrefOf(it))} />)}</RowList>
 */
export function RowList({ children }: RowListProps) {
  return (
    <View role="list">
      {Children.map(children, (row) =>
        row === null || row === undefined ? null : <View role="listitem">{row}</View>,
      )}
    </View>
  );
}
