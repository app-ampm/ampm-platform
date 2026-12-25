import { useStartMenuVersion, useUpdateMenuVersion } from "@ampm/api-client";
import type { MenuDetail, MenuVersion } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { draftOf, nextVersionNumber } from "@/features/shown-versions/version.format";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

const SUMMARY_MAX = 2000;

export interface LineSheetProps {
  readonly projectId: string;
  readonly menu: MenuDetail;
  /** The draft whose line changes; null starts the next version. */
  readonly version: MenuVersion | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** Called with a version just started, to look at. */
  readonly onStarted: (versionId: string) => void;
}

const draftFromVersion = (version: MenuVersion | null) => ({ summary: version?.summary ?? "" });

/** Starts a version with the dishes of the one before it, or saves a draft's line; nothing changed closes the sheet. */
function useLineForm({ projectId, menu, version, isOpen, onClose, onStarted }: LineSheetProps) {
  const opened = useAtOpening(isOpen, version);
  const { draft, patch } = useSheetDraft(isOpen, opened, draftFromVersion);
  const of = { projectId, menuId: menu.id };
  const start = useStartMenuVersion(of);
  const update = useUpdateMenuVersion({ ...of, versionId: opened?.id ?? "" });
  const change = useSheetChange(onClose);
  const isPending = start.isPending || update.isPending;
  const submit = (): void => {
    if (isPending) return;
    const summary = textOrNull(withoutNul(draft.summary));
    if (opened) {
      if (summary === opened.summary) return onClose();
      return change(update, { summary }, () => ({ title: "The line is saved", tone: "success" }));
    }
    change(start, { summary, courses: menu.versions[0]?.courses ?? [] }, (answer) => {
      const started = draftOf(answer);
      if (started) onStarted(started.id);
      return { title: `Version ${started?.versionNumber ?? ""} is started`, tone: "success" };
    });
  };
  return { draft, patch, opened, isPending, submit };
}

/**
 * What a version is, or what changed in it, in a line the family reads beside it (TW-35). For a menu with no draft it
 * starts the next version, which begins with the dishes of the one before it.
 *
 *   <LineSheet {...{ projectId, menu }} version={draft} isOpen={isOpen} onClose={close} onStarted={look} />
 */
export function LineSheet(props: LineSheetProps) {
  const { menu, isOpen, onClose } = props;
  const { draft, patch, opened, isPending, submit } = useLineForm(props);
  const number = opened?.versionNumber ?? nextVersionNumber(menu);
  const before = menu.versions[0];
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={opened ? `Version ${number}` : `Add version ${number}`}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="line-submit">
          {opened ? "Save" : `Start version ${number}`}
        </Button>
      }
      testID="line-sheet"
    >
      <Stack gap={4}>
        {!opened && before ? (
          <Text>{`It begins with the dishes of version ${before.versionNumber}. Change them on the page, then share it.`}</Text>
        ) : null}
        <Input
          label={number === 1 ? "A line about it" : "What changed"}
          multiline
          value={draft.summary}
          onChangeText={(summary) => patch({ summary })}
          placeholder="e.g. No onion or garlic in the kadhi, and malpua instead of jalebi."
          maxLength={SUMMARY_MAX}
          helpText="The family reads this beside it."
          testID="menu-summary"
        />
      </Stack>
    </Sheet>
  );
}
