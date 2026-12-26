import { Pressable, View } from "react-native";

import type { HomesToCallShow, HomeToCall } from "@ampm/core";
import { Avatar, cn, focusRingStyles, pressableRowStyles, Text } from "@ampm/ui";

import { RingButton } from "@/components/ring-button";
import { RowList } from "@/components/row-list";

import { homeLine, rowEnd } from "./guest-calls.format";

export interface CallRowsProps {
  readonly homes: readonly HomeToCall[];
  readonly show: HomesToCallShow;
  /** Shows one beside the list, or over it. */
  readonly onOpen: (home: HomeToCall) => void;
  /** The one shown beside the list. */
  readonly chosenId: string | undefined;
}

interface CallRowProps extends Omit<CallRowsProps, "homes" | "chosenId"> {
  readonly home: HomeToCall;
  readonly isChosen: boolean;
  readonly now: Date;
}

/** Who they are and how often they were called, and why under it, whole on a phone too. */
function RowWords({ name, line, end }: Readonly<Record<"name" | "line" | "end", string>>) {
  return (
    <>
      <Avatar name={name} />
      <View className="min-w-0 flex-1 gap-0.5">
        <View className="flex-row items-center justify-between gap-3">
          <Text weight="extrabold" numberOfLines={1} className="shrink">
            {name}
          </Text>
          <Text weight="bold" tone="muted" className="text-md">
            {end}
          </Text>
        </View>
        <Text tone="muted" className="text-md">
          {line}
        </Text>
      </View>
    </>
  );
}

function CallRow({ home, show, onOpen, isChosen, now }: CallRowProps) {
  const { household, to, phone } = home;
  const line = homeLine(home, now);
  const end = rowEnd(home, show, now);
  return (
    <View
      className={cn("flex-row items-center gap-2 rounded-2xl pr-2", isChosen && "bg-surface-inset")}
    >
      <Pressable
        onPress={() => onOpen(home)}
        accessibilityRole="button"
        accessibilityLabel={[household.name, line, end].join(". ")}
        aria-current={isChosen ? "true" : undefined}
        className={cn(
          "min-w-0 flex-1 flex-row items-center gap-3.5 rounded-2xl px-3 py-3.5",
          pressableRowStyles,
          focusRingStyles,
        )}
        testID={`call-${household.id}`}
      >
        <RowWords name={household.name} line={line} end={end} />
      </Pressable>
      <RingButton
        name={to ?? household.name}
        phone={phone}
        isSign
        testID={`ring-${household.id}`}
      />
    </View>
  );
}

/**
 * The homes to call, a row each (Admin-Calls): who they are, why, how often they were called, and the button that rings
 * them. Give it a paper card.
 *
 *   <CallRows homes={calls.items} show="now" onOpen={choose} chosenId={chosen?.household.id} />
 */
export function CallRows({ homes, chosenId, ...rest }: CallRowsProps) {
  const now = new Date();
  return (
    <RowList>
      {homes.map((home) => (
        <CallRow
          key={home.household.id}
          home={home}
          isChosen={home.household.id === chosenId}
          now={now}
          {...rest}
        />
      ))}
    </RowList>
  );
}
