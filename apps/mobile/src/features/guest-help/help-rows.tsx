import { View } from "react-native";

import { useMe } from "@ampm/api-client";
import type { GuestHelpItem } from "@ampm/core";
import { ListItem, Stack, Text, type PressTarget } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { CHOSEN_A11Y, ChosenMark } from "@/features/guest-calls/chosen-mark";
import { useMinute } from "@/features/inbox/use-minute";

import { helpEnd, helpLine, underLine } from "./guest-help.format";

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
  const from = underLine(item);
  const { label, tone, under } = helpEnd(item, readerId, now);
  return (
    <View>
      {isChosen ? <ChosenMark testID="help-chosen-mark" /> : null}
      <ListItem
        tone="plain"
        title={line}
        titleLines={2}
        subtitle={from}
        subtitleLines={4}
        trailing={
          <Stack align="end">
            <StatusMark label={label} tone={tone} />
            <Text tone="muted" className="text-xs">
              {under}
            </Text>
          </Stack>
        }
        showChevron
        {...press}
        accessibilityLabel={[line, from, label, under].filter(Boolean).join(". ")}
        testID={`help-${item.id}`}
        {...(isChosen ? CHOSEN_A11Y : {})}
      />
    </View>
  );
}

/**
 * The guests who need help, a row each (AGuestHelp): what they need, who they are or where they came from, who has it
 * and how long they have waited. A bar beside its rules marks the one shown beside the list.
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
