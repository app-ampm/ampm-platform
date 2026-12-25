import { useState } from "react";

import { useRemoveGuest, useUpdateGuest } from "@ampm/api-client";
import type { Guest, Household } from "@ampm/core";
import { Button, ConfirmSheet, Row, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { guestName } from "./guests.format";
import { useGuestPermissions } from "./use-guest-permissions";

export interface GuestPlaceProps {
  readonly household: Household;
  readonly guest: Guest;
  readonly onDone: () => void;
}

/** Takes one person off, asking first. */
function TakeOff({ household, guest, onDone }: GuestPlaceProps) {
  const [isAsking, setAsking] = useState(false);
  const remove = useRemoveGuest(household.projectId);
  const send = useSheetChange(onDone);
  const name = guestName(guest);
  const off = () => ({ title: `${name} is off the list`, tone: "success" }) as const;
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        icon="trash"
        onPress={() => setAsking(true)}
        testID="guest-remove"
      >
        Take them off the list
      </Button>
      <ConfirmSheet
        open={isAsking}
        onClose={() => setAsking(false)}
        title={`Take ${name} off the list?`}
        description="They are no longer asked to anything, and no count has them. The others of the household stay."
        confirmLabel="Take them off"
        destructive
        loading={remove.isPending}
        onConfirm={() => send(remove, guest.id, off)}
        testID="guest-remove-confirm"
      />
    </>
  );
}

/**
 * Where a person stands in their household: the one AMPM writes to, or no longer on the list. The main contact is not
 * taken off before another is chosen, and the last of a household only with it.
 *
 *   <GuestPlace household={household} guest={guest} onDone={close} />
 */
export function GuestPlace({ household, guest, onDone }: GuestPlaceProps) {
  const { canRemove } = useGuestPermissions();
  const update = useUpdateGuest(household.projectId);
  const send = useSheetChange(onDone);
  const makeMain = (): void =>
    send(update, { guestId: guest.id, body: { isPrimary: true } }, () => ({
      title: `AMPM writes to ${guestName(guest)} now`,
      tone: "success",
    }));
  if (household.guests.length < 2) return null;
  if (guest.isPrimary) {
    return (
      <Text tone="muted" className="text-md">
        This is the main contact. To take them off the list, make someone else it first.
      </Text>
    );
  }
  return (
    <Row gap={2} wrap>
      <Button
        variant="secondary"
        size="sm"
        icon="phone"
        loading={update.isPending}
        onPress={makeMain}
        testID="guest-make-main"
      >
        Make them the main contact
      </Button>
      {canRemove ? <TakeOff household={household} guest={guest} onDone={onDone} /> : null}
    </Row>
  );
}
