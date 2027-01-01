import { useState } from "react";

import { useSortGuestHelp } from "@ampm/api-client";
import { GUEST_HELP_NOTE_MAX } from "@ampm/core";
import { Button, Card, FormArea, Input, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useKeptText } from "@/lib/kept-state";

import type { HelpHolderProps } from "./help-holder";

/** What a household wrote, in its own words. */
export function HelpMessage({ message }: { readonly message: string }) {
  return (
    <Card tone="flat" padding="none" className="px-4.5 py-3.5" testID="help-message">
      <Text tone="primary" selectable>
        {message}
      </Text>
    </Card>
  );
}

/**
 * Marks what a household asked as done, with a note for the team if there is anything to say (AC-10.13).
 *
 *   {isClaim(item) ? null : <HelpAsk projectId={projectId} item={item} />}
 */
export function HelpAsk({ projectId, item }: HelpHolderProps) {
  const [note, setNote] = useKeptText(`guest-help-${item.id}`);
  const [isNoting, setIsNoting] = useState(false);
  const sort = useSortGuestHelp(projectId, item.id);
  const change = useSheetChange(() => setNote(""));
  const submit = (): void => {
    if (sort.isPending) return;
    change(sort, note.trim() || null, () => ({ title: "It’s sorted", tone: "success" }));
  };
  return (
    <FormArea gap={3}>
      {isNoting || note !== "" ? (
        <Input
          label="A note for the team"
          multiline
          value={note}
          onChangeText={setNote}
          helpText="What you did, or told them."
          maxLength={GUEST_HELP_NOTE_MAX}
          testID="help-sort-note"
        />
      ) : (
        <Button
          variant="link"
          size="sm"
          onPress={() => setIsNoting(true)}
          className="self-start"
          testID="help-sort-add-note"
        >
          Add a note
        </Button>
      )}
      <Button size="lg" fullWidth loading={sort.isPending} onPress={submit} testID="help-sort">
        Mark as sorted
      </Button>
    </FormArea>
  );
}
