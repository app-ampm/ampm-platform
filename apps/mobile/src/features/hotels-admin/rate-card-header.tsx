import type { RateCardView } from "@ampm/core";
import { Button, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { rateCardStatusLabel, rateCardStatusTone } from "./hotels-admin.format";

export interface RateCardHeaderActions {
  readonly onEdit: () => void;
  readonly onVerify: () => void;
  readonly onDuplicate: () => void;
  readonly onRetire: () => void;
  readonly onDelete: () => void;
}

type ActionProps = RateCardHeaderActions & { readonly card: RateCardView };

/** A live card's own actions: Edit, Verify while it is a draft or stale, and Retire. */
function EditActions({ card, onEdit, onVerify, onRetire }: ActionProps) {
  const id = `rate-card-${card.id}`;
  const canVerify = card.status === "draft" || card.status === "stale";
  return (
    <>
      <Button variant="secondary" size="sm" icon="edit" onPress={onEdit} testID={`${id}-edit`}>
        Edit
      </Button>
      {canVerify ? (
        <Button
          variant="highlight"
          size="sm"
          icon="check"
          onPress={onVerify}
          testID={`${id}-verify`}
        >
          Verify
        </Button>
      ) : null}
      <Button variant="ghost" size="sm" icon="lock" onPress={onRetire} testID={`${id}-retire`}>
        Retire
      </Button>
    </>
  );
}

/**
 * The card's actions. A retired card is read-only (D-236): it keeps only Duplicate, for a new season,
 * and Delete.
 */
function CardActions(props: ActionProps) {
  const { card, onDuplicate, onDelete } = props;
  const id = `rate-card-${card.id}`;
  return (
    <Row gap={2} wrap>
      {card.status === "retired" ? null : <EditActions {...props} />}
      <Button
        variant="secondary"
        size="sm"
        icon="copy"
        onPress={onDuplicate}
        testID={`${id}-duplicate`}
      >
        Duplicate for next season
      </Button>
      <Button
        variant="ghost"
        size="sm"
        icon="trash"
        accessibilityLabel={`Delete ${card.name}`}
        onPress={onDelete}
        testID={`${id}-delete`}
      />
    </Row>
  );
}

/** The card's name, status, validity and actions; a retired card says why it cannot be edited. */
export function RateCardHeader({
  card,
  ...actions
}: RateCardHeaderActions & { readonly card: RateCardView }) {
  return (
    <Stack gap={2}>
      <Row gap={2} align="center" justify="between">
        <Text variant="heading" numberOfLines={1} className="flex-1">
          {card.name}
        </Text>
        <StatusChip
          label={rateCardStatusLabel(card.status)}
          tone={rateCardStatusTone(card.status)}
          size="sm"
        />
      </Row>
      {card.validFrom || card.validTo ? (
        <Text variant="bodySmall" tone="muted">
          {`${card.validFrom ?? "—"} to ${card.validTo ?? "—"}`}
        </Text>
      ) : null}
      {card.status === "retired" ? (
        <Text variant="bodySmall" tone="muted" testID={`rate-card-${card.id}-retired-note`}>
          Retired: clients no longer see these rates. Duplicate it to price a new season.
        </Text>
      ) : null}
      <CardActions card={card} {...actions} />
    </Stack>
  );
}
