import type { FoundGuest } from "@ampm/core";
import { Button, Sheet, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { CAN_SAVE_FILES } from "@/features/admin/download-file";

import { checkWords, listWords } from "./guest-data.format";
import { useSaveGuestData } from "./use-save-guest-data";

interface ActionsProps {
  readonly guest: FoundGuest;
  readonly onErase: () => void;
}

function Actions({ guest, onErase }: ActionsProps) {
  const { save, isSaving } = useSaveGuestData();
  return (
    <Stack gap={2}>
      {CAN_SAVE_FILES ? (
        <Button
          icon="download"
          fullWidth
          loading={isSaving}
          onPress={() => save(guest)}
          testID="guest-data-save"
        >
          Download what we hold
        </Button>
      ) : (
        <Text tone="muted">To download what we hold, open AMPM in a browser.</Text>
      )}
      <Button
        variant="destructive"
        icon="trash"
        fullWidth
        onPress={onErase}
        testID="guest-data-erase"
      >
        Erase them for good
      </Button>
    </Stack>
  );
}

export interface GuestDataSheetProps {
  /** Null while it is closed. */
  readonly guest: FoundGuest | null;
  readonly onClose: () => void;
  readonly onErase: () => void;
}

/**
 * One guest who asked about their own details: whose guest they are, so that nobody takes another of the same name, then
 * the file to hand to them and the way to erase them.
 *
 *   <GuestDataSheet guest={guest} onClose={close} onErase={() => go("erase")} />
 */
export function GuestDataSheet({ guest, onClose, onErase }: GuestDataSheetProps) {
  return (
    <Sheet
      open={guest !== null}
      onClose={onClose}
      title={guest?.name ?? "A guest"}
      footer={guest ? <Actions {...{ guest, onErase }} /> : null}
      testID="guest-data-sheet"
    >
      {guest ? (
        <Stack gap={4}>
          <FactRows
            items={[
              { key: "wedding", label: "Wedding", value: guest.wedding.name },
              { key: "household", label: "Household", value: guest.household.name },
              { key: "reach", label: "Reach them", value: guest.reach },
              { key: "list", label: "Now", value: listWords(guest) },
            ]}
          />
          <Text>{checkWords(guest)}</Text>
          <Text tone="muted">
            The file only names what they are allergic to and our own notes: tell them those
            yourself.
          </Text>
        </Stack>
      ) : null}
    </Sheet>
  );
}
