import { useMoveLostItem } from "@ampm/api-client";
import { LOST_ITEM_OUTCOME_MAX, type LostItem } from "@ampm/core";
import { Input, Sheet, Stack, Text } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { DayButton } from "@/features/wedding-day/day-button";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { ownerDraftFrom, ownerSent } from "./lost-item-form";
import { OwnerField } from "./owner-field";

/** It is somebody's, or they take it. */
export type OwnerAsk = "claimed" | "returned";

const LOOKS = {
  claimed: {
    title: "Somebody says it’s theirs",
    label: "Whose is it?",
    save: "Keep it for them",
    said: "It is kept for them",
    missing: "Say whose it is",
  },
  returned: {
    title: "Give it back",
    label: "Who takes it?",
    save: "They have it",
    said: "It is given back",
    missing: "Say who takes it",
  },
} as const;

export interface OwnerSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly target: { readonly ask: OwnerAsk; readonly item: LostItem } | null;
  readonly onClose: () => void;
}

const draftFromTarget = (target: OwnerSheetProps["target"]) => ownerDraftFrom(target?.item ?? null);

function useOwner({ projectId, target, onClose }: OwnerSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const sheet = useSheetDraft(isOpen, opened, draftFromTarget);
  const move = useMoveLostItem(projectId);
  const change = useSheetChange(onClose);
  const owner = ownerSent(sheet.draft);
  const submit = (): void => {
    if (!opened || move.isPending) return;
    sheet.setShowErrors(owner === null);
    if (owner === null) return;
    const { ask, item } = opened;
    const said = { title: LOOKS[ask].said, tone: "success" } as const;
    const sent = { version: item.version, status: ask, owner };
    change(move, { itemId: item.id, move: sent }, () => said);
  };
  const { draft, patch, showErrors } = sheet;
  return {
    draft,
    patch,
    isMissing: showErrors && owner === null,
    isPending: move.isPending,
    submit,
  };
}

/**
 * Whose something that was found is, or who takes it: a guest of the wedding or anybody else by name. Whoever is known
 * already stands there.
 *
 *   <OwnerSheet projectId={projectId} target={{ ask: "returned", item }} onClose={close} />
 */
export function OwnerSheet(props: OwnerSheetProps) {
  const { projectId, target, onClose } = props;
  const { draft, patch, isMissing, isPending, submit } = useOwner(props);
  const shown = useLast(target);
  const look = LOOKS[shown?.ask ?? "claimed"];
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={look.title}
      footer={
        <DayButton fullWidth loading={isPending} onPress={submit} testID="lost-owner-save">
          {look.save}
        </DayButton>
      }
      testID="lost-owner-sheet"
    >
      <Stack gap={4}>
        <Text>{shown?.item.what}</Text>
        <OwnerField
          {...{ projectId, draft }}
          label={look.label}
          onChange={patch}
          errorText={isMissing ? look.missing : undefined}
        />
      </Stack>
    </Sheet>
  );
}

export interface ElsewhereSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly item: LostItem | null;
  readonly onClose: () => void;
}

const freshOutcome = (_item: LostItem | null) => ({ outcome: "" });

function useElsewhere({ projectId, item, onClose }: ElsewhereSheetProps) {
  const isOpen = item !== null;
  const opened = useAtOpening(isOpen, item);
  const sheet = useSheetDraft(isOpen, opened, freshOutcome);
  const move = useMoveLostItem(projectId);
  const change = useSheetChange(onClose);
  const outcome = textOrNull(withoutNul(sheet.draft.outcome));
  const submit = (): void => {
    if (!opened || move.isPending) return;
    sheet.setShowErrors(outcome === null);
    if (outcome === null) return;
    const { id: itemId, version } = opened;
    const said = { title: "It is written down", tone: "success" } as const;
    change(move, { itemId, move: { version, status: "disposed", outcome } }, () => said);
  };
  const { draft, patch, showErrors } = sheet;
  const isMissing = showErrors && outcome === null;
  return { draft, patch, isMissing, isPending: move.isPending, submit };
}

/**
 * It goes to nobody of the wedding: what became of it, in a line.
 *
 *   <ElsewhereSheet projectId={projectId} item={item} onClose={close} />
 */
export function ElsewhereSheet(props: ElsewhereSheetProps) {
  const { item, onClose } = props;
  const { draft, patch, isMissing, isPending, submit } = useElsewhere(props);
  const shown = useLast(item);
  return (
    <Sheet
      open={item !== null}
      onClose={onClose}
      title="It went elsewhere"
      footer={
        <DayButton fullWidth loading={isPending} onPress={submit} testID="lost-elsewhere-save">
          Write it down
        </DayButton>
      }
      testID="lost-elsewhere-sheet"
    >
      <Stack gap={4}>
        <Text>{shown?.what}</Text>
        <Input
          label="What became of it"
          required
          multiline
          placeholder="e.g. Left with the hotel’s front desk, who keep it for a month"
          value={draft.outcome}
          onChangeText={(typed) => patch({ outcome: typed })}
          errorText={isMissing ? "Say what became of it" : undefined}
          maxLength={LOST_ITEM_OUTCOME_MAX}
          testID="lost-outcome"
        />
      </Stack>
    </Sheet>
  );
}
