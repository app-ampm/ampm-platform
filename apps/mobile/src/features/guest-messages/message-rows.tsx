import { useState } from "react";
import { Pressable, View } from "react-native";

import type { GuestMessage } from "@ampm/core";
import {
  cn,
  focusRingStyles,
  pagePress,
  pressableRowStyles,
  StatusChip,
  Text,
  type PressTarget,
} from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { householdHref } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useMinute } from "@/features/inbox/use-minute";
import { usePageLink } from "@/navigation/use-page-link";

import { messageChip, messageLine } from "./guest-messages.format";
import { HandMessageSheet } from "./hand-message-sheet";

interface MessageRowProps {
  readonly title: string;
  readonly message: GuestMessage;
  /** Undefined where a press would lead nowhere new. */
  readonly press: PressTarget | undefined;
  readonly now: Date;
  /** Where it is, under the words: beside them it cuts the invitation's name short in a household's side column. */
  readonly isNarrow: boolean;
}

const ROW = "flex-row items-center gap-3.5 rounded-2xl px-3 py-3";

function MessageRow({ title, message, press, now, isNarrow }: MessageRowProps) {
  const line = messageLine(message, now);
  const chip = messageChip(message);
  const mark = <StatusChip {...chip} size="sm" />;
  const words = (
    <>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text weight="extrabold" numberOfLines={2}>
          {title}
        </Text>
        <Text tone="muted" className="text-md">
          {line}
        </Text>
        {isNarrow ? <View className="self-start pt-1">{mark}</View> : null}
      </View>
      {isNarrow ? null : mark}
    </>
  );
  if (!press) return <View className={ROW}>{words}</View>;
  return (
    <Pressable
      {...pagePress(press)}
      accessibilityLabel={[title, line, chip.label].join(". ")}
      className={cn(ROW, pressableRowStyles, focusRingStyles)}
      testID={`message-${message.id}`}
    >
      {words}
    </Pressable>
  );
}

/** Whether somebody still has something to do or to put right about a message that goes by hand. */
const isHandled = ({ isByHand, status }: GuestMessage): boolean =>
  isByHand && status !== "cancelled" && status !== "waiting";

export interface MessageRowsProps {
  readonly projectId: string;
  readonly messages: readonly GuestMessage[];
  /** What a row is called: the household (default), or the invitation, on the household's own page. */
  readonly by?: "household" | "invitation" | undefined;
}

/**
 * The messages households were sent, a row each with where it is. One that goes by hand opens the sheet it is sent
 * from; any other opens its household. Give it a paper card.
 *
 *   <MessageRows projectId={projectId} messages={messages.items} />
 */
export function MessageRows({ projectId, messages, by = "household" }: MessageRowsProps) {
  const now = useMinute();
  const link = usePageLink();
  const { messages: rights } = useGuestPermissions();
  const [openId, setOpenId] = useState<string | null>(null);
  const isOfHousehold = by === "invitation";
  const pressOf = (message: GuestMessage): PressTarget | undefined => {
    if (rights.canChange && isHandled(message)) return { onPress: () => setOpenId(message.id) };
    return isOfHousehold ? undefined : link(householdHref(projectId, message.household.id));
  };
  return (
    <>
      <RowList>
        {messages.map((message) => (
          <MessageRow
            key={message.id}
            title={isOfHousehold ? message.invitation.title : message.household.name}
            message={message}
            press={pressOf(message)}
            now={now}
            isNarrow={isOfHousehold}
          />
        ))}
      </RowList>
      <HandMessageSheet
        projectId={projectId}
        message={messages.find(({ id }) => id === openId) ?? null}
        hasHouseholdLink={!isOfHousehold}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}
