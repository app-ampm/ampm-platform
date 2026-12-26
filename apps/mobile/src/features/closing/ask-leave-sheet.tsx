import { useAskClosingLeave } from "@ampm/api-client";
import type { ClosingItem } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { hasErrors, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { closingTitle } from "./closing-items";

const TEXT_MAX = 1000;
const LABELS = {
  reason: "Why it can’t be settled",
  cover: "What happens with it instead",
} as const;
const ORDER = ["reason", "cover"] as const;
type Draft = Readonly<Record<keyof typeof LABELS, string>>;
const NO_ERRORS: Partial<Draft> = {};

/** What was said the last time it was asked for. */
const askDraft = (item: ClosingItem | null): Draft => ({
  reason: item?.exception?.reason ?? "",
  cover: item?.exception?.cover ?? "",
});
const sent = (text: string): string => withoutNul(text).trim();

export interface AskLeaveSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly item: ClosingItem | null;
  readonly onClose: () => void;
}

function useAsk({ projectId, item, onClose }: AskLeaveSheetProps) {
  const opened = useAtOpening(item !== null, item);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(
    item !== null,
    opened,
    askDraft,
  );
  const ask = useAskClosingLeave(projectId);
  const change = useSheetChange(onClose);
  const { blocked, fieldRef } = useBlockedSave(LABELS, ORDER);
  const errors = {
    reason: sent(draft.reason) ? undefined : "Say why it can’t be settled",
    cover: sent(draft.cover) ? undefined : "Say what happens with it instead",
  };
  const submit = (): void => {
    if (!opened || ask.isPending) return;
    setShowErrors(hasErrors(errors));
    if (blocked(errors)) return;
    const { key, version } = opened;
    const wish = { key, version, reason: sent(draft.reason), cover: sent(draft.cover) };
    change(ask, wish, () => ({ title: "The Super Admins have been asked", tone: "success" }));
  };
  const shown = showErrors ? errors : NO_ERRORS;
  return { opened, draft, patch, errors: shown, fieldRef, isPending: ask.isPending, submit };
}

/**
 * Ask a Super Admin to close the wedding with one item still open (AC-15.6, D-427).
 *
 *   <AskLeaveSheet projectId={projectId} item={item} onClose={close} />
 */
export function AskLeaveSheet(props: AskLeaveSheetProps) {
  const { opened, draft, patch, errors, fieldRef, isPending, submit } = useAsk(props);
  return (
    <Sheet
      open={props.item !== null}
      onClose={props.onClose}
      title="Ask to leave it open"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="closing-ask-send">
          Ask a Super Admin
        </Button>
      }
      testID="closing-ask"
    >
      <Stack gap={4}>
        <Text>{opened ? `To close the wedding without “${closingTitle(opened.key)}”.` : ""}</Text>
        {ORDER.map((field) => (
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
