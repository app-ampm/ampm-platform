import type { GuestListItem } from "@ampm/core";
import { Card, ListItem, LongRows, Row, StatusChip } from "@ampm/ui";

import { PickMark } from "@/components/pick-mark";

import { GuestFunctionsMarks } from "./guest-functions-marks";
import { guestRowLabel, isPicked, type GuestsListProps } from "./guest-picking";
import { foodWords, guestName, householdLine, SIDE_WORDS } from "./guests.format";
import { replyLook } from "./replies.format";

/** Whose side they are on, whose wedding where the list is over many, and what they eat. */
function metaOf(guest: GuestListItem, weddingOf: GuestsListProps["weddingOf"]): string {
  const { household, projectId } = guest;
  const words = [SIDE_WORDS[household.side].long, weddingOf?.(projectId), foodWords(guest)];
  return words.filter(Boolean).join(", ");
}

/**
 * The guests as rows on one paper card, on a phone: who they came with, their side, what they eat, what they are asked
 * to and where their reply stands. A row opens the household or, while guests are being picked, picks them.
 *
 *   <GuestsRows guests={page.items} linkTo={linkTo} />
 */
export function GuestsRows({ guests, linkTo, picking, functions, weddingOf }: GuestsListProps) {
  return (
    <Card tone="paper" padding="none" className="px-4.5 py-2" testID="guests-rows">
      <LongRows
        rows={guests}
        keyExtractor={({ id }) => id}
        renderRow={(guest, index) => (
          <ListItem
            tone="plain"
            title={guestName(guest)}
            titleLines={2}
            subtitle={householdLine(guest.household)}
            meta={metaOf(guest, weddingOf)}
            leading={picking ? <PickMark isPicked={isPicked(picking, guest.id)} /> : undefined}
            footer={
              guest.invitedTo ? (
                <Row gap={2} wrap>
                  <GuestFunctionsMarks invitedTo={guest.invitedTo} functions={functions} isSmall />
                  <StatusChip size="sm" {...replyLook(guest.invitedTo)} />
                </Row>
              ) : undefined
            }
            {...(picking ? { onPress: () => picking.onToggle(guest.id) } : linkTo(guest))}
            accessibilityLabel={guestRowLabel(guest, { picking, weddingOf })}
            className={index === 0 ? "border-t-0" : undefined}
            testID={`guest-row-${guest.id}`}
          />
        )}
      />
    </Card>
  );
}
