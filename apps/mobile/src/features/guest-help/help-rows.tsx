import { Pressable, View } from "react-native";

import { useMe } from "@ampm/api-client";
import type { GuestHelpItem } from "@ampm/core";
import {
  Avatar,
  cn,
  focusRingStyles,
  pagePress,
  pressableRowStyles,
  Text,
  type PressTarget,
} from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { useMinute } from "@/features/inbox/use-minute";

import { helpChip, helpLine, underLine, waited } from "./guest-help.format";

export interface HelpRowsProps {
  readonly items: readonly GuestHelpItem[];
  /** What a press on one does: it opens its page, or shows it beside the list. */
  readonly pressOf: (item: GuestHelpItem) => PressTarget;
  /** The one shown beside the list. */
  readonly chosenId: string | undefined;
}

interface HelpRowProps {
  readonly item: GuestHelpItem;
  readonly press: PressTarget;
  readonly isChosen: boolean;
  readonly now: Date;
}

function HelpRow({ item, press, isChosen, now }: HelpRowProps) {
  const readerId = useMe().data?.principal.userId;
  const line = helpLine(item);
  const under = underLine(item, readerId);
  // How long is what matters while it waits; once settled, how it was.
  const end = item.status === "open" ? waited(item, now) : helpChip(item).label;
  const spoken = item.status === "open" ? `Waiting ${end}` : end;
  return (
    <Pressable
      {...pagePress(press)}
      accessibilityLabel={[line, under, spoken].join(". ")}
      aria-current={isChosen ? "true" : undefined}
      className={cn(
        "flex-row items-center gap-3.5 rounded-2xl px-3 py-3.5",
        isChosen && "bg-surface-inset",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={`help-${item.id}`}
    >
      <Avatar name={item.name} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text weight="extrabold" numberOfLines={2}>
          {line}
        </Text>
        <Text tone="muted" numberOfLines={1} className="text-md">
          {under}
        </Text>
      </View>
      <Text weight="bold" tone="muted" className="text-md">
        {end}
      </Text>
    </Pressable>
  );
}

/**
 * The guests who need help, a row each (Admin-GuestHelp): what they need, who they are, who has it and how long they
 * have waited. Give it a paper card.
 *
 *   <HelpRows items={calls.items} pressOf={open} chosenId={chosen?.id} />
 */
export function HelpRows({ items, pressOf, chosenId }: HelpRowsProps) {
  const now = useMinute();
  return (
    <RowList>
      {items.map((item) => (
        <HelpRow
          key={item.id}
          item={item}
          press={pressOf(item)}
          isChosen={item.id === chosenId}
          now={now}
        />
      ))}
    </RowList>
  );
}
