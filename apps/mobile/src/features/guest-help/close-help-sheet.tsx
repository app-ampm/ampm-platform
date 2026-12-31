import { useState } from "react";

import { useCloseGuestHelp } from "@ampm/api-client";
import { GUEST_HELP_NOTE_MAX, type GuestHelpItem } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { isClaim } from "./guest-help.format";

interface CloseProps {
  readonly projectId: string;
  readonly item: GuestHelpItem;
  readonly onClose: () => void;
}

/** What closing it means for whoever asked. */
function closingWords(item: GuestHelpItem): string {
  if (!isClaim(item))
    return "Nobody has to look at it any more. They are not told, so ring them if they wait to hear.";
  if (item.household) {
    return `Their name and number open ${item.household.name} no more, and their page closes if it is open.`;
  }
  return "They stay off the guest list, and can still ring you.";
}

/** The reason and its button together: both are gone with the sheet, so each opening starts empty. */
function CloseBody({ projectId, item, onClose }: CloseProps) {
  const [note, setNote] = useState("");
  const [isTried, setIsTried] = useState(false);
  const close = useCloseGuestHelp(projectId, item.id);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    if (note.trim() === "") return setIsTried(true);
    if (close.isPending) return;
    change(close, note.trim(), () => ({ title: "It’s closed", tone: "success" }));
  };
  return (
    <Stack gap={4}>
      <Text>{closingWords(item)}</Text>
      <Input
        label="Why"
        required
        multiline
        value={note}
        onChangeText={setNote}
        helpText="Only the team reads this."
        errorText={isTried && note.trim() === "" ? "Write why" : undefined}
        maxLength={GUEST_HELP_NOTE_MAX}
        testID="help-close-why"
      />
      <Button
        size="lg"
        fullWidth
        loading={close.isPending}
        onPress={submit}
        testID="help-close-submit"
      >
        Close it
      </Button>
    </Stack>
  );
}

/**
 * Closes a guest's call for help with the reason: they are nobody's guest, there is nothing to do, or it was matched to
 * the wrong household.
 *
 *   <CloseHelpSheet open={isClosing} onClose={done} projectId={projectId} item={item} />
 */
export function CloseHelpSheet({ open, ...props }: CloseProps & { readonly open: boolean }) {
  return (
    <Sheet open={open} onClose={props.onClose} title="Close this one?" testID="help-close-sheet">
      {open ? <CloseBody {...props} /> : null}
    </Sheet>
  );
}
