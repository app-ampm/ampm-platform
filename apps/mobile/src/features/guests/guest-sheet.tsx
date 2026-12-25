import type { Guest, GuestFunction, Household } from "@ampm/core";
import { Button, Sheet, Stack } from "@ampm/ui";

import {
  GuestAgeFields,
  GuestAskField,
  GuestContactFields,
  GuestFoodField,
  GuestMoreFields,
  GuestNameFields,
} from "./guest-fields";
import { GuestPlace } from "./guest-place";
import { guestName } from "./guests.format";
import { useGuestForm } from "./use-guest-form";

export interface GuestSheetProps {
  readonly household: Household;
  /** The person being changed; null adds one. */
  readonly guest: Guest | null;
  /** What a new person can be asked to; none for whoever may not ask guests. */
  readonly functions: readonly GuestFunction[];
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/**
 * Add a person to a household, or change one (TW-51): only a first name must be given. At the foot of a person already
 * on the list stand making them the main contact, and taking them off.
 *
 *   <GuestSheet household={household} guest={null} functions={functions} isOpen={isAdding} onClose={close} />
 */
export function GuestSheet({ household, guest, functions, isOpen, onClose }: GuestSheetProps) {
  const form = useGuestForm({ household, guest, isOpen, onClose });
  const fields = { ...form, testID: "guest" };
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={guest ? guestName(guest) : "Add a person"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="guest-save">
          {guest ? "Save" : "Add them"}
        </Button>
      }
      testID="guest-sheet"
    >
      <Stack gap={4}>
        <GuestNameFields {...fields} />
        <GuestAgeFields {...fields} />
        {guest ? null : <GuestAskField {...fields} functions={functions} />}
        <GuestFoodField {...fields} />
        <GuestContactFields {...fields} />
        <GuestMoreFields {...fields} />
        {guest ? <GuestPlace household={household} guest={guest} onDone={onClose} /> : null}
      </Stack>
    </Sheet>
  );
}
