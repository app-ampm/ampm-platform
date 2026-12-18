import type { ReconciliationItemView } from "@ampm/core";
import { ListItem, StatusChip } from "@ampm/ui";

import {
  itemAmounts,
  itemReference,
  itemTitle,
  itemTone,
  itemWhen,
  kindLabel,
} from "./reconciliation.format";

export interface ReconciliationItemRowProps {
  readonly item: ReconciliationItemView;
  readonly onOpen: (item: ReconciliationItemView) => void;
}

/** One finding: whose money, the two amounts, the order to look up, and its kind. */
export function ReconciliationItemRow({ item, onOpen }: ReconciliationItemRowProps) {
  return (
    <ListItem
      title={itemTitle(item)}
      subtitle={itemAmounts(item)}
      meta={`${itemReference(item)} · ${itemWhen(item)}`}
      trailing={<StatusChip label={kindLabel(item.kind)} tone={itemTone(item)} size="sm" />}
      showChevron
      onPress={() => onOpen(item)}
      accessibilityLabel={`${kindLabel(item.kind)}: ${itemTitle(item)}, ${itemAmounts(item)}`}
      testID={`recon-item-${item.id}`}
    />
  );
}
