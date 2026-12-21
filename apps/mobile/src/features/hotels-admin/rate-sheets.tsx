import { useDeleteRateCard, useDeleteRateItem } from "@ampm/api-client";
import type { RateCardView, RateItemView } from "@ampm/core";
import { ConfirmSheet, useToast } from "@ampm/ui";

import { RateCardDuplicateSheet } from "./rate-card-duplicate-sheet";
import { RateCardEditSheet } from "./rate-card-edit-sheet";
import { RateCardRetireSheet } from "./rate-card-retire-sheet";
import { RateItemEditSheet } from "./rate-item-edit-sheet";
import { VerifyCardSheet } from "./verify-card-sheet";

/** What is open over the rates page; one at a time. `item: null` adds a line. */
export type RateSheet =
  | { readonly kind: "new" | "edit" | "verify" | "duplicate" | "retire" | "remove" }
  | { readonly kind: "item"; readonly item: RateItemView | null }
  | { readonly kind: "remove-item"; readonly item: RateItemView };

interface SeasonSheetsProps {
  readonly hotelId: string;
  /** The season on the page. */
  readonly card: RateCardView;
  readonly sheet: RateSheet | null;
  readonly onClose: () => void;
  /** A copied season, to show it once it exists. */
  readonly onCreated: (card: RateCardView) => void;
}

/** Asked before a season goes, with its lines. */
function RemoveSeason({ hotelId, card, sheet, onClose }: SeasonSheetsProps) {
  const toast = useToast();
  const remove = useDeleteRateCard(hotelId);
  const confirm = (): void => {
    if (remove.isPending) return;
    remove.mutate(card.id, {
      onSuccess: () => {
        toast.show({ title: `${card.name} was removed`, tone: "success" });
        onClose();
      },
      onError: () => toast.show({ title: "Could not remove the season", tone: "danger" }),
    });
  };
  return (
    <ConfirmSheet
      open={sheet?.kind === "remove"}
      onClose={onClose}
      title={`Remove ${card.name}?`}
      description="The season and its lines leave the hotel."
      confirmLabel="Remove"
      destructive
      loading={remove.isPending}
      onConfirm={confirm}
      testID={`rate-card-${card.id}-remove`}
    />
  );
}

/** Asked before one line goes. */
function RemoveLine({ hotelId, card, sheet, onClose }: SeasonSheetsProps) {
  const toast = useToast();
  const remove = useDeleteRateItem(hotelId);
  const confirm = (): void => {
    if (sheet?.kind !== "remove-item" || remove.isPending) return;
    remove.mutate(
      { cardId: card.id, itemId: sheet.item.id },
      {
        onSuccess: () => {
          toast.show({ title: "The line was removed", tone: "success" });
          onClose();
        },
        onError: () => toast.show({ title: "Could not remove the line", tone: "danger" }),
      },
    );
  };
  return (
    <ConfirmSheet
      open={sheet?.kind === "remove-item"}
      onClose={onClose}
      title="Remove this line?"
      description={`It leaves ${card.name}, and clients no longer see it.`}
      confirmLabel="Remove"
      destructive
      loading={remove.isPending}
      onConfirm={confirm}
      testID={`rate-item-remove-${card.id}`}
    />
  );
}

/**
 * Everything that opens over one season: its editor, a line's, Mark as checked, Copy to another season,
 * Close, and the two removals. The page's own New season sheet is not here: it needs no season.
 *
 *   <RateSheets hotelId={id} card={card} sheet={sheet} onClose={close} onCreated={open} />
 */
export function RateSheets(props: SeasonSheetsProps) {
  const { hotelId, card, sheet, onClose, onCreated } = props;
  return (
    <>
      <RateCardEditSheet
        hotelId={hotelId}
        open={sheet?.kind === "edit"}
        card={card}
        onClose={onClose}
      />
      <RateItemEditSheet
        hotelId={hotelId}
        cardId={card.id}
        open={sheet?.kind === "item"}
        item={sheet?.kind === "item" ? sheet.item : null}
        onClose={onClose}
      />
      <RateCardDuplicateSheet
        hotelId={hotelId}
        card={sheet?.kind === "duplicate" ? card : null}
        onClose={onClose}
        onCreated={onCreated}
      />
      <RateCardRetireSheet
        hotelId={hotelId}
        card={sheet?.kind === "retire" ? card : null}
        onClose={onClose}
      />
      <VerifyCardSheet
        hotelId={hotelId}
        cardId={sheet?.kind === "verify" ? card.id : null}
        onClose={onClose}
      />
      <RemoveSeason {...props} />
      <RemoveLine {...props} />
    </>
  );
}
