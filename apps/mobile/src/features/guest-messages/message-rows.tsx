import { useState } from "react";

import type { GuestMessage } from "@ampm/core";
import { ListItem, type PressTarget } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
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

function MessageRow({ title, message, press, now, isNarrow }: MessageRowProps) {
  const line = messageLine(message, now);
  const chip = messageChip(message);
  const mark = <StatusMark {...chip} />;
  return (
    <ListItem
      tone="plain"
      title={title}
      titleLines={2}
      subtitle={line}
      subtitleLines={4}
      trailing={isNarrow ? undefined : mark}
      footer={isNarrow ? mark : undefined}
      {...(press && {
        ...press,
        showChevron: true,
        accessibilityLabel: [title, line, chip.label].join(". "),
        testID: `message-${message.id}`,
      })}
    />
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
 * The messages households were sent, a ruled row each with where it is. One that goes by hand opens the sheet it is
 * sent from; any other opens its household.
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
