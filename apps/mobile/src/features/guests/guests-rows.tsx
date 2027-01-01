import { ListItem } from "@ampm/ui";

import { PickMark } from "@/components/pick-mark";
import { LongRowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import { guestRowLabel, isPicked, type GuestsListProps } from "./guest-picking";
import { guestName, householdLine } from "./guests.format";
import { replyLook } from "./replies.format";

/**
 * The guests as rows on a phone (AmGuests): who they came with, and where their reply stands. A row opens the household
 * or, while guests are being picked, picks them.
 *
 *   <GuestsRows guests={page.items} linkTo={linkTo} />
 */
export function GuestsRows({ guests, linkTo, picking, weddingOf }: GuestsListProps) {
  return (
    <LongRowList
      rows={guests}
      keyExtractor={({ id }) => id}
      renderRow={(guest) => (
        <ListItem
          tone="plain"
          title={guestName(guest)}
          titleLines={2}
          subtitle={householdLine(guest.household)}
          meta={weddingOf?.(guest.projectId)}
          leading={picking ? <PickMark isPicked={isPicked(picking, guest.id)} /> : undefined}
          trailing={guest.invitedTo ? <StatusMark {...replyLook(guest.invitedTo)} /> : undefined}
          {...(picking ? { onPress: () => picking.onToggle(guest.id) } : linkTo(guest))}
          accessibilityLabel={guestRowLabel(guest, { picking, weddingOf })}
          testID={`guest-row-${guest.id}`}
        />
      )}
    />
  );
}
