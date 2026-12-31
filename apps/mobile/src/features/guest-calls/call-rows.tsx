import { View } from "react-native";

import type { HomesToCallShow, HomeToCall } from "@ampm/core";
import { ListItem, Stack, Text } from "@ampm/ui";

import { RingButton } from "@/components/ring-button";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import { CHOSEN_A11Y, ChosenMark } from "./chosen-mark";
import { homeLine, rowEnd, triesWords } from "./guest-calls.format";

export interface CallRowsProps {
  readonly homes: readonly HomeToCall[];
  readonly show: HomesToCallShow;
  /** Shows its call beside the list, or over it on a phone. */
  readonly onOpen: (home: HomeToCall) => void;
  /** The one whose call shows. */
  readonly chosenId: string | undefined;
}

interface CallRowProps extends Omit<CallRowsProps, "homes" | "chosenId"> {
  readonly home: HomeToCall;
  readonly isFirst: boolean;
  readonly isChosen: boolean;
  readonly now: Date;
}

function CallRow({ home, show, onOpen, isFirst, isChosen, now }: CallRowProps) {
  const { household, to, phone, tries } = home;
  const line = homeLine(home, now);
  const end = rowEnd(home, { show, isFirst }, now);
  const called = triesWords(tries);
  return (
    <View className="flex-row items-center gap-3 border-t border-subtle">
      {isChosen ? <ChosenMark testID="calls-chosen-mark" /> : null}
      <ListItem
        tone="plain"
        title={household.name}
        titleLines={2}
        subtitle={line}
        subtitleLines={4}
        trailing={
          <Stack align="end">
            {end ? <StatusMark {...end} /> : null}
            <Text tone="muted" className="text-xs">
              {called}
            </Text>
          </Stack>
        }
        onPress={() => onOpen(home)}
        accessibilityLabel={[household.name, line, end?.label, called].filter(Boolean).join(". ")}
        className="min-w-0 flex-1 border-t-0"
        testID={`call-${household.id}`}
        {...(isChosen ? CHOSEN_A11Y : {})}
      />
      <RingButton
        name={to ?? household.name}
        phone={phone}
        isSign
        variant="night"
        testID={`ring-${household.id}`}
      />
    </View>
  );
}

/**
 * The homes to call, a row each (ACalls): who they are, why, how often they were called, and the button that rings them.
 * A bar beside its rules marks the one whose call shows.
 *
 *   <CallRows homes={calls.items} show="now" onOpen={choose} chosenId={chosen?.household.id} />
 */
export function CallRows({ homes, chosenId, ...rest }: CallRowsProps) {
  const now = new Date();
  return (
    <RowList>
      {homes.map((home, index) => (
        <CallRow
          key={home.household.id}
          home={home}
          isFirst={index === 0}
          isChosen={home.household.id === chosenId}
          now={now}
          {...rest}
        />
      ))}
    </RowList>
  );
}
