import { useSetArtistFee } from "@ampm/api-client";
import { moneyFromRupees, rupeesFromMinor, type ArtistBooking, type Money } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { InternalHint } from "@/features/hotels-admin/internal-hint";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { feeFault } from "./act-form";

/** The act whose fee is written, with what stands there now. */
export interface FeeTarget {
  readonly act: ArtistBooking;
  readonly fee: Money | null;
}

export interface FeeSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly target: FeeTarget | null;
  readonly onClose: () => void;
}

const draftFrom = (target: FeeTarget | null): { readonly fee: string } => ({
  fee: target?.fee ? rupeesFromMinor(target.fee.minor) : "",
});

/** What is typed, its check and the save. */
function useFee({ projectId, target, onClose }: FeeSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, opened, draftFrom);
  const set = useSetArtistFee(projectId);
  const change = useSheetChange(onClose);
  const fault = feeFault(draft.fee);
  const submit = (): void => {
    setShowErrors(fault !== undefined);
    if (!opened || fault !== undefined || set.isPending) return;
    const given = { artistId: opened.act.id, fee: moneyFromRupees(draft.fee) };
    change(set, given, () => ({ title: "What the act is paid is saved", tone: "success" }));
  };
  return {
    performance: opened?.act.performance ?? "",
    fee: draft.fee,
    setFee: (fee: string): void => patch({ fee }),
    errorText: showErrors ? fault : undefined,
    isPending: set.isPending,
    submit,
  };
}

/**
 * What AMPM pays an act (RESTRICTED-FINANCE, D-405). Empty takes it away.
 *
 *   <FeeSheet projectId={wedding.id} target={{ act, fee }} onClose={close} />
 */
export function FeeSheet(props: FeeSheetProps) {
  const { performance, fee, setFee, errorText, isPending, submit } = useFee(props);
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title="What the act is paid"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="act-fee-save">
          Save
        </Button>
      }
      testID="act-fee-sheet"
    >
      <Stack gap={4}>
        <InternalHint text="The family never sees this" />
        <Text>{performance}</Text>
        <Input
          label="For the whole act"
          prefix="₹"
          keyboardType="decimal-pad"
          value={fee}
          onChangeText={setFee}
          placeholder="e.g. 85000"
          errorText={errorText}
          testID="act-fee"
        />
      </Stack>
    </Sheet>
  );
}
