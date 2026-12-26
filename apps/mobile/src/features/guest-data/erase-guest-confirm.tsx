import { useState } from "react";

import { useEraseGuest } from "@ampm/api-client";
import { erasureAskedBy, type ErasureAskedBy, type FoundGuest } from "@ampm/core";
import { ConfirmSheet, Stack, Text } from "@ampm/ui";

import { MediaOptionPicker } from "@/features/hotels-admin/media-option-picker";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { ASKED_BY_WORDS, erasedWords, erasingPoints } from "./guest-data.format";

/** Who asked, unsaid each time the sheet opens for somebody, and what is missing before it can go. */
function useErasing(guest: FoundGuest | null, onErased: () => void) {
  const erase = useEraseGuest();
  const send = useSheetChange(onErased);
  const [askedBy, setAskedBy] = useState<ErasureAskedBy | null>(null);
  const [isMissing, setMissing] = useState(false);
  const [shown, setShown] = useState(guest);
  if (guest !== shown) {
    setShown(guest);
    setAskedBy(null);
    setMissing(false);
  }
  const confirm = (): void => {
    if (!guest || erase.isPending) return;
    if (!askedBy) return setMissing(true);
    send(erase, { guest, askedBy }, (went) => ({
      title: `${guest.name} is erased`,
      description: erasedWords(went, guest.household.name),
      tone: "success",
    }));
  };
  const choose = (who: ErasureAskedBy): void => {
    setAskedBy(who);
    setMissing(false);
  };
  return { askedBy, choose, isMissing, confirm, isErasing: erase.isPending };
}

export interface EraseGuestConfirmProps {
  /** Null while it is closed. */
  readonly guest: FoundGuest | null;
  readonly onClose: () => void;
  readonly onErased: () => void;
}

/**
 * Erase one guest for good (AC-27.2, D-394), once somebody has read what that does: to the numbers, to their household
 * and to whom AMPM writes. Who asked is a choice, so that no name gets into the history.
 *
 *   <EraseGuestConfirm guest={guest} onClose={back} onErased={close} />
 */
export function EraseGuestConfirm({ guest, onClose, onErased }: EraseGuestConfirmProps) {
  const { askedBy, choose, isMissing, confirm, isErasing } = useErasing(guest, onErased);
  return (
    <ConfirmSheet
      open={guest !== null}
      onClose={onClose}
      title={`Erase ${guest?.name ?? "them"} for good?`}
      description="Their name, how to reach them, what they told us, their room, their journey and any identity document go. This can’t be undone."
      confirmLabel="Erase them for good"
      destructive
      loading={isErasing}
      onConfirm={confirm}
      testID="guest-data-confirm"
    >
      <Stack gap={4}>
        <Stack gap={2} testID="guest-data-points">
          {(guest ? erasingPoints(guest) : []).map((point) => (
            <Text key={point} tone="muted">
              {point}
            </Text>
          ))}
        </Stack>
        <MediaOptionPicker
          label="Who asked for it"
          required
          value={askedBy}
          options={erasureAskedBy.options}
          optionLabel={(who) => ASKED_BY_WORDS[who]}
          onChange={choose}
          errorText={isMissing ? "Say who asked for it" : undefined}
          testID="guest-data-asked"
        />
      </Stack>
    </ConfirmSheet>
  );
}
