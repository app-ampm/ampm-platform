import { useState } from "react";

import { useDeleteRateCard, useDeleteRateItem } from "@ampm/api-client";
import type { RateCardView, RateItemView } from "@ampm/core";
import { Button, Card, ConfirmSheet, Row, Stack, Text, useToast } from "@ampm/ui";

import type { RateItemPlaces } from "./hotels-admin.format";
import { RateCardDuplicateSheet } from "./rate-card-duplicate-sheet";
import { RateCardEditSheet } from "./rate-card-edit-sheet";
import { RateCardHeader } from "./rate-card-header";
import { RateCardRetireSheet } from "./rate-card-retire-sheet";
import { RateItemEditSheet } from "./rate-item-edit-sheet";
import { RateItemRow } from "./rate-item-row";
import { VerifyCardSheet } from "./verify-card-sheet";

/** The edit / verify / delete state for one rate card and its items, kept out of the view. */
function useRateCardPanel(hotelId: string, card: RateCardView) {
  const toast = useToast();
  const deleteCard = useDeleteRateCard(hotelId);
  const deleteItem = useDeleteRateItem(hotelId);
  const [editingCard, setEditingCard] = useState<{ readonly card: RateCardView } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [deletingCard, setDeletingCard] = useState(false);
  const [season, setSeason] = useState<"duplicate" | "retire" | null>(null);
  const [itemEditing, setItemEditing] = useState<{ readonly item: RateItemView | null } | null>(
    null,
  );
  const [itemDeleting, setItemDeleting] = useState<RateItemView | null>(null);
  const confirmDeleteCard = (): void => {
    if (deleteCard.isPending) return;
    deleteCard.mutate(card.id, {
      onSuccess: () => {
        toast.show({ title: `${card.name} removed`, tone: "success" });
        setDeletingCard(false);
      },
      onError: () => toast.show({ title: "Could not remove the rate card", tone: "danger" }),
    });
  };
  const confirmDeleteItem = (): void => {
    if (!itemDeleting || deleteItem.isPending) return;
    deleteItem.mutate(
      { cardId: card.id, itemId: itemDeleting.id },
      {
        onSuccess: () => {
          toast.show({ title: "Rate item removed", tone: "success" });
          setItemDeleting(null);
        },
        onError: () => toast.show({ title: "Could not remove the rate item", tone: "danger" }),
      },
    );
  };
  return {
    editingCard,
    setEditingCard,
    verifying,
    setVerifying,
    deletingCard,
    setDeletingCard,
    season,
    setSeason,
    itemEditing,
    setItemEditing,
    itemDeleting,
    setItemDeleting,
    confirmDeleteCard,
    confirmDeleteItem,
    cardDeletePending: deleteCard.isPending,
    itemDeletePending: deleteItem.isPending,
  };
}

type Panel = ReturnType<typeof useRateCardPanel>;

interface RateItemListProps {
  readonly card: RateCardView;
  readonly places: RateItemPlaces | undefined;
  /** Absent on a retired card, whose items are read-only. */
  readonly onEdit?: ((item: RateItemView) => void) | undefined;
  readonly onDelete?: ((item: RateItemView) => void) | undefined;
}

/** The card's rate items, each with the room or venue it prices; a hint while it has none. */
function RateItemList({ card, places, onEdit, onDelete }: RateItemListProps) {
  if (card.items.length === 0) {
    return (
      <Text variant="bodySmall" tone="muted">
        No items yet. Add the rates this card covers.
      </Text>
    );
  }
  return (
    <Stack gap={3}>
      {card.items.map((item) => (
        <RateItemRow
          key={item.id}
          item={item}
          places={places}
          onEdit={onEdit ? () => onEdit(item) : undefined}
          onDelete={onDelete ? () => onDelete(item) : undefined}
        />
      ))}
    </Stack>
  );
}

/** The card's rate items, with an action to add one unless the card is retired. */
function RateCardItems({ onAdd, ...list }: RateItemListProps & { readonly onAdd?: () => void }) {
  return (
    <Stack gap={3}>
      <Row justify="between" align="center">
        <Text variant="label">Items</Text>
        {onAdd ? (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={onAdd}
            testID={`rate-card-${list.card.id}-add-item`}
          >
            Add item
          </Button>
        ) : null}
      </Row>
      <RateItemList {...list} />
    </Stack>
  );
}

/** Duplicate for next season, and Retire (D-236): one open at a time. */
function RateCardSeasonSheets({
  hotelId,
  card,
  panel,
}: {
  readonly hotelId: string;
  readonly card: RateCardView;
  readonly panel: Panel;
}) {
  return (
    <>
      <RateCardDuplicateSheet
        hotelId={hotelId}
        card={panel.season === "duplicate" ? card : null}
        onClose={() => panel.setSeason(null)}
      />
      <RateCardRetireSheet
        hotelId={hotelId}
        card={panel.season === "retire" ? card : null}
        onClose={() => panel.setSeason(null)}
      />
    </>
  );
}

/** The card's own editors, verify sheet and the two remove confirms. */
function RateCardSheets({
  hotelId,
  card,
  panel,
}: {
  readonly hotelId: string;
  readonly card: RateCardView;
  readonly panel: Panel;
}) {
  return (
    <>
      <RateCardEditSheet
        hotelId={hotelId}
        open={panel.editingCard !== null}
        card={panel.editingCard?.card ?? null}
        onClose={() => panel.setEditingCard(null)}
      />
      <RateItemEditSheet
        hotelId={hotelId}
        cardId={card.id}
        open={panel.itemEditing !== null}
        item={panel.itemEditing?.item ?? null}
        onClose={() => panel.setItemEditing(null)}
      />
      <RateCardSeasonSheets hotelId={hotelId} card={card} panel={panel} />
      <VerifyCardSheet
        hotelId={hotelId}
        cardId={panel.verifying ? card.id : null}
        onClose={() => panel.setVerifying(false)}
      />
      <ConfirmSheet
        open={panel.deletingCard}
        onClose={() => panel.setDeletingCard(false)}
        title={`Remove ${card.name}?`}
        description="This removes the rate card and its items from the hotel."
        confirmLabel="Remove"
        destructive
        loading={panel.cardDeletePending}
        onConfirm={panel.confirmDeleteCard}
        testID={`rate-card-${card.id}-remove`}
      />
      <ConfirmSheet
        open={panel.itemDeleting !== null}
        onClose={() => panel.setItemDeleting(null)}
        title="Remove rate item?"
        description="This removes the rate item from the card."
        confirmLabel="Remove"
        destructive
        loading={panel.itemDeletePending}
        onConfirm={panel.confirmDeleteItem}
        testID={`rate-item-remove-${card.id}`}
      />
    </>
  );
}

export interface RateCardPanelProps {
  readonly hotelId: string;
  readonly card: RateCardView;
  /** The hotel's live rooms and venues (the staff hotel the screen reads); undefined until it loads. */
  readonly places: RateItemPlaces | undefined;
}

/**
 * One rate card: its header, its items, and the editors, verify, season and remove sheets it owns. A
 * retired card's items are read-only (D-236).
 */
export function RateCardPanel({ hotelId, card, places }: RateCardPanelProps) {
  const panel = useRateCardPanel(hotelId, card);
  const editable = card.status !== "retired";
  return (
    <Card testID={`rate-card-panel-${card.id}`}>
      <Stack gap={4}>
        <RateCardHeader
          card={card}
          onEdit={() => panel.setEditingCard({ card })}
          onVerify={() => panel.setVerifying(true)}
          onDuplicate={() => panel.setSeason("duplicate")}
          onRetire={() => panel.setSeason("retire")}
          onDelete={() => panel.setDeletingCard(true)}
        />
        <RateCardItems
          card={card}
          places={places}
          onAdd={editable ? () => panel.setItemEditing({ item: null }) : undefined}
          onEdit={editable ? (item) => panel.setItemEditing({ item }) : undefined}
          onDelete={editable ? (item) => panel.setItemDeleting(item) : undefined}
        />
      </Stack>
      <RateCardSheets hotelId={hotelId} card={card} panel={panel} />
    </Card>
  );
}
