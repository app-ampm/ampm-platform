import { useAskClosingLeave } from "@ampm/api-client";
import type { ClosingItem, ClosingKey } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { hasErrors, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { MediaOptionPicker } from "@/features/hotels-admin/media-option-picker";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { closingTitle } from "./closing-items";

const TEXT_MAX = 1000;
const LABELS = {
  key: "Which one",
  reason: "Why it can’t be settled",
  cover: "What happens with it instead",
} as const;
const ORDER = ["key", "reason", "cover"] as const;
const TEXTS = ["reason", "cover"] as const;

interface Draft {
  readonly key: ClosingKey | null;
  readonly reason: string;
  readonly cover: string;
}
const NO_ERRORS: Partial<Record<keyof Draft, string>> = {};

/** What was said the last time it was asked for. */
const wordsOf = (item: ClosingItem | undefined): Pick<Draft, "reason" | "cover"> => ({
  reason: item?.exception?.reason ?? "",
  cover: item?.exception?.cover ?? "",
});
/** Where only one can be asked about, it is that one. */
const askDraft = (items: readonly ClosingItem[]): Draft => {
  const only = items.length === 1 ? items[0] : undefined;
  return { key: only?.key ?? null, ...wordsOf(only) };
};
const sent = (text: string): string => withoutNul(text).trim();

export interface AskLeaveSheetProps {
  readonly projectId: string;
  /** Those that can be asked about. */
  readonly items: readonly ClosingItem[];
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

function useAsk({ projectId, items, isOpen, onClose }: AskLeaveSheetProps) {
  const opened = useAtOpening(isOpen, items);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, opened, askDraft);
  const ask = useAskClosingLeave(projectId);
  const change = useSheetChange(onClose);
  const { blocked, fieldRef } = useBlockedSave(LABELS, ORDER);
  const item = opened.find(({ key }) => key === draft.key);
  const errors = {
    key: item ? undefined : "Choose which one",
    reason: sent(draft.reason) ? undefined : "Say why it can’t be settled",
    cover: sent(draft.cover) ? undefined : "Say what happens with it instead",
  };
  const choose = (key: ClosingKey): void => {
    // What is typed stays; an empty form has what was said of this one before.
    const isEmpty = !draft.reason && !draft.cover;
    patch({ key, ...(isEmpty && wordsOf(opened.find((each) => each.key === key))) });
  };
  const submit = (): void => {
    if (ask.isPending) return;
    setShowErrors(hasErrors(errors));
    if (blocked(errors) || !item) return;
    const { key, version } = item;
    const wish = { key, version, reason: sent(draft.reason), cover: sent(draft.cover) };
    change(ask, wish, () => ({ title: "The Super Admins have been asked", tone: "success" }));
  };
  const shown = showErrors ? errors : NO_ERRORS;
  const form = { opened, item, draft, patch, choose, fieldRef };
  return { ...form, errors: shown, isPending: ask.isPending, submit };
}

type Form = ReturnType<typeof useAsk>;

/** Which one it is about, asked only where there is a choice. */
function WhichOne({ opened, item, draft, choose, errors }: Form) {
  if (opened.length === 1 && item) {
    return <Text>{`To close the wedding without “${closingTitle(item.key)}”.`}</Text>;
  }
  return (
    <MediaOptionPicker
      label={LABELS.key}
      required
      value={draft.key}
      options={opened.map(({ key }) => key)}
      optionLabel={closingTitle}
      onChange={choose}
      errorText={errors.key}
      testID="closing-ask-item"
    />
  );
}

/**
 * Ask a Super Admin to close the wedding with one item still open (AC-15.6, D-427).
 *
 *   <AskLeaveSheet projectId={projectId} items={askable} isOpen={isAsking} onClose={close} />
 */
export function AskLeaveSheet(props: AskLeaveSheetProps) {
  const form = useAsk(props);
  const { draft, patch, errors, fieldRef, isPending, submit } = form;
  return (
    <Sheet
      open={props.isOpen}
      onClose={props.onClose}
      title="Ask to leave one open"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="closing-ask-send">
          Ask a Super Admin
        </Button>
      }
      testID="closing-ask"
    >
      <Stack gap={4}>
        <WhichOne {...form} />
        {TEXTS.map((field) => (
          <Input
            key={field}
            label={LABELS[field]}
            required
            multiline
            placeholder={field === "cover" ? "e.g. The hotel keeps it for a year" : undefined}
            value={draft[field]}
            onChangeText={(text) => patch({ [field]: text })}
            errorText={errors[field]}
            maxLength={TEXT_MAX}
            ref={fieldRef(field)}
            testID={`closing-ask-${field}`}
          />
        ))}
      </Stack>
    </Sheet>
  );
}
