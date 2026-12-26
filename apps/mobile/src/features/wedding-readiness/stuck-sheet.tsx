import { useMarkCheck } from "@ampm/api-client";
import type { ReadinessCheck } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

const REASON_MAX = 1000;

export interface CheckOnSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly target: ReadinessCheck | null;
  readonly onClose: () => void;
}

const draftFrom = (check: ReadinessCheck | null) => ({ reason: check?.blockedReason ?? "" });

function useStuck({ projectId, target, onClose }: CheckOnSheetProps) {
  const isOpen = target !== null;
  const check = useAtOpening(isOpen, target);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, check, draftFrom);
  const mark = useMarkCheck(projectId);
  const change = useSheetChange(onClose);
  const blockedReason = withoutNul(draft.reason).trim();
  const isWrong = showErrors && blockedReason === "";
  const submit = (): void => {
    if (!check || mark.isPending) return;
    setShowErrors(blockedReason === "");
    if (blockedReason === "") return;
    const body = { status: "blocked", blockedReason, version: check.version } as const;
    change(mark, { checkId: check.id, mark: body }, () => ({
      title: "The wedding’s managers know it is stuck",
      tone: "success",
    }));
  };
  return { check, draft, patch, isWrong, isPending: mark.isPending, submit };
}

/**
 * Say what a check is stuck on; the wedding's managers hear of it (AC-13.3, D-401).
 *
 *   <StuckSheet projectId={projectId} target={check} onClose={close} />
 */
export function StuckSheet(props: CheckOnSheetProps) {
  const { check, draft, patch, isWrong, isPending, submit } = useStuck(props);
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title="It’s stuck"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="check-stuck-save">
          Mark it stuck
        </Button>
      }
      testID="check-stuck-sheet"
    >
      <Stack gap={4}>
        <Text>{check?.title}</Text>
        <Input
          label="What is it stuck on?"
          required
          multiline
          placeholder="e.g. The generator has not come"
          value={draft.reason}
          onChangeText={(reason) => patch({ reason })}
          errorText={isWrong ? "Say what it is stuck on" : undefined}
          maxLength={REASON_MAX}
          testID="check-stuck-reason"
        />
      </Stack>
    </Sheet>
  );
}
