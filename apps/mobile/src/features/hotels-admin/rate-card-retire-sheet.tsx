import { useRetireRateCard } from "@ampm/api-client";
import { isAppError, type RateCardView } from "@ampm/core";
import { ConfirmSheet, useToast } from "@ampm/ui";

export interface RateCardRetireSheetProps {
  readonly hotelId: string;
  /** The card to retire while the sheet is open; null closes it. */
  readonly card: RateCardView | null;
  readonly onClose: () => void;
}

/**
 * Retire a rate card at the end of its season (TW-23, D-236): clients stop seeing its rates, and it can
 * no longer be edited, only duplicated or removed.
 */
export function RateCardRetireSheet({ hotelId, card, onClose }: RateCardRetireSheetProps) {
  const toast = useToast();
  const retire = useRetireRateCard(hotelId);
  const confirm = (): void => {
    if (!card || retire.isPending) return;
    retire.mutate(card.id, {
      onSuccess: () => {
        toast.show({ title: `${card.name} retired`, tone: "success" });
        onClose();
      },
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "Could not retire the rate card",
          tone: "danger",
        }),
    });
  };
  return (
    <ConfirmSheet
      open={card !== null}
      onClose={onClose}
      title={`Retire ${card?.name ?? "rate card"}?`}
      description="Clients stop seeing these rates, and the card can no longer be edited. You can still duplicate it for a new season."
      confirmLabel="Retire"
      destructive
      loading={retire.isPending}
      onConfirm={confirm}
      testID="rate-card-retire"
    />
  );
}
