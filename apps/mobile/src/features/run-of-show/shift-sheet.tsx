import { useShiftCues } from "@ampm/api-client";
import { indiaClock, type FunctionRunOfShow } from "@ampm/core";
import { Button, SegmentedControl, Select, Sheet, Stack, Text } from "@ampm/ui";

import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface ShiftSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly target: FunctionRunOfShow | null;
  readonly onClose: () => void;
}

const EVERYTHING = "all";
const SEARCH_FROM = 8;
const STEPS = [5, 10, 15, 30, 60].map((minutes) => ({
  value: String(minutes),
  label: String(minutes),
}));
const WAYS = [
  { value: "later", label: "Later" },
  { value: "earlier", label: "Earlier" },
];

interface ShiftDraft {
  readonly way: string;
  readonly minutes: string;
  /** From which moment on, by its id, or all that is still to come. */
  readonly from: string;
}

/** Each opening starts from the board's own quarter of an hour later. */
const freshDraft = (_target: FunctionRunOfShow | null): ShiftDraft => ({
  way: "later",
  minutes: "15",
  from: EVERYTHING,
});

const comingOf = (entry: FunctionRunOfShow | null) =>
  (entry?.cues ?? []).filter(({ status }) => status === "pending");

function useShift({ projectId, target, onClose }: ShiftSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const { draft, patch } = useSheetDraft(isOpen, opened, freshDraft);
  const shift = useShiftCues(projectId);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    if (!opened || shift.isPending) return;
    const minutes = Number(draft.minutes) * (draft.way === "later" ? 1 : -1);
    const fromCueId = draft.from === EVERYTHING ? null : draft.from;
    const given = { functionId: opened.function.id, shift: { minutes, fromCueId } };
    change(shift, given, () => ({ title: "The times are moved", tone: "success" }));
  };
  return { opened, draft, patch, isPending: shift.isPending, submit };
}

/** By how much, and which way. */
function HowFar({ draft, patch }: Pick<ReturnType<typeof useShift>, "draft" | "patch">) {
  return (
    <>
      <Stack gap={2}>
        <Text weight="semibold">By how many minutes</Text>
        <SegmentedControl
          accessibilityLabel="Minutes"
          fullWidth
          options={STEPS}
          value={draft.minutes}
          onChange={(minutes) => patch({ minutes })}
          testID="shift-minutes"
        />
      </Stack>
      <SegmentedControl
        accessibilityLabel="Later or earlier"
        fullWidth
        options={WAYS}
        value={draft.way}
        onChange={(way) => patch({ way })}
        testID="shift-way"
      />
    </>
  );
}

const momentsOf = (entry: FunctionRunOfShow | null) => [
  { value: EVERYTHING, label: "Everything still to come" },
  ...comingOf(entry).map(({ id, startsAt, title }) => ({
    value: id,
    label: `From ${indiaClock(startsAt)}, ${title}`,
  })),
];

/**
 * Move the times of what is still to come, earlier or later: all of it, or from one moment on (TW-73, D-408).
 *
 *   <ShiftSheet projectId={projectId} target={entry} onClose={close} />
 */
export function ShiftSheet(props: ShiftSheetProps) {
  const { opened, draft, patch, isPending, submit } = useShift(props);
  const moments = momentsOf(opened);
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title="Move the times"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="shift-save">
          Move them
        </Button>
      }
      testID="shift-sheet"
    >
      <Stack gap={4}>
        <Select
          label="What moves"
          value={draft.from}
          options={moments}
          onChange={(from) => patch({ from })}
          searchable={moments.length > SEARCH_FROM}
          searchLabel="Find a moment"
          testID="shift-from"
        />
        <HowFar draft={draft} patch={patch} />
      </Stack>
    </Sheet>
  );
}
