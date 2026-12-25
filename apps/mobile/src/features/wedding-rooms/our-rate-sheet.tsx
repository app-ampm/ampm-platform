import { useSetRoomRate } from "@ampm/api-client";
import { moneyFromRupees, rupeesFromMinor, type Money, type RoomBlock } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { InternalHint } from "@/features/hotels-admin/internal-hint";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { rateFault } from "./room-block-form";

/** The rooms whose rate is written, with what stands there now. */
export interface OurRateTarget {
  readonly block: RoomBlock;
  readonly rate: Money | null;
}

export interface OurRateSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly target: OurRateTarget | null;
  readonly onClose: () => void;
}

const draftFrom = (target: OurRateTarget | null): { readonly rate: string } => ({
  rate: target?.rate ? rupeesFromMinor(target.rate.minor) : "",
});

/** What is typed, its check and the save. */
function useOurRate({ projectId, target, onClose }: OurRateSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, opened, draftFrom);
  const set = useSetRoomRate(projectId);
  const change = useSheetChange(onClose);
  const fault = rateFault(draft.rate);
  const submit = (): void => {
    setShowErrors(fault !== undefined);
    if (!opened || fault !== undefined || set.isPending) return;
    const given = { blockId: opened.block.id, ourRate: moneyFromRupees(draft.rate) };
    change(set, given, () => ({ title: "AMPM’s rate is saved", tone: "success" }));
  };
  return {
    kind: opened?.block.category.name ?? "",
    rate: draft.rate,
    setRate: (rate: string): void => patch({ rate }),
    errorText: showErrors ? fault : undefined,
    isPending: set.isPending,
    submit,
  };
}

/**
 * What AMPM itself pays a hotel for a room a night (RESTRICTED-FINANCE, D-382), apart from what the family pays. Empty
 * takes it away.
 *
 *   <OurRateSheet projectId={wedding.id} target={{ block, rate }} onClose={close} />
 */
export function OurRateSheet(props: OurRateSheetProps) {
  const { kind, rate, setRate, errorText, isPending, submit } = useOurRate(props);
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title="What AMPM pays"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="rooms-our-rate-submit">
          Save
        </Button>
      }
      testID="rooms-our-rate-sheet"
    >
      <Stack gap={4}>
        <InternalHint text="The family never sees this" />
        <Text>{kind}</Text>
        <Input
          label="A room a night"
          prefix="₹"
          keyboardType="decimal-pad"
          value={rate}
          onChangeText={setRate}
          placeholder="e.g. 9500"
          errorText={errorText}
          testID="rooms-our-rate"
        />
      </Stack>
    </Sheet>
  );
}
