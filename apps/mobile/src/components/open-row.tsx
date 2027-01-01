import { View } from "react-native";

import { ListItem, type ListItemProps } from "@ampm/ui";

/** Screen readers hear the open one as the current one: selected natively, aria-current on the web. */
const CURRENT = { "aria-current": "true", accessibilityState: { selected: true } } as const;

export interface OpenRowProps extends Omit<ListItemProps, "tone" | "className"> {
  /** The one that stands open beside the list. */
  readonly isOpen: boolean;
}

/**
 * A row of a list whose open one stands beside it (APlansAdm, ALists, AMessages2): a gold bar marks which that is.
 *
 *   <RowList>{plans.map((it) => <OpenRow key={it.id} title={it.name} isOpen={it === open} onPress={…} />)}</RowList>
 */
export function OpenRow({ isOpen, ...row }: OpenRowProps) {
  return (
    <View className="border-t border-subtle">
      {isOpen ? <View className="absolute inset-y-2.5 -left-3 w-1 rounded-full bg-brand" /> : null}
      <ListItem
        tone="plain"
        showChevron
        titleLines={2}
        {...(isOpen ? CURRENT : {})}
        {...row}
        className="border-t-0"
      />
    </View>
  );
}
