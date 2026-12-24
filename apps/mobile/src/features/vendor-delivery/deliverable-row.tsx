import { View } from "react-native";

import { useMoveVendorDeliverable } from "@ampm/api-client";
import type { VendorDeliverable, VendorDeliverableStatus } from "@ampm/core";
import { Button, cn, Row, StatusChip, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  deliverableAbout,
  deliverableChips,
  deliverableStory,
  moveLabel,
} from "./deliverables.format";
import type { DeliveryRights } from "./use-delivery-permissions";

/** A sheet that asks about one thing a vendor brings; null while it is closed. */
export interface DeliverableAsk {
  readonly projectId: string;
  readonly optionId: string;
  readonly deliverable: VendorDeliverable | null;
  readonly onClose: () => void;
}

export interface DeliverableRowProps {
  readonly projectId: string;
  readonly optionId: string;
  readonly deliverable: VendorDeliverable;
  readonly rights: DeliveryRights;
  readonly isFirst: boolean;
  readonly onEdit: (deliverable: VendorDeliverable) => void;
  readonly onSendBack: (deliverable: VendorDeliverable) => void;
  readonly onRemove: (deliverable: VendorDeliverable) => void;
}

/** One press moves it on; sending it back asks what to put right first. */
function Steps({ projectId, optionId, deliverable, rights, onSendBack }: DeliverableRowProps) {
  const { id, title, status } = deliverable;
  const move = useMoveVendorDeliverable(projectId, optionId, id);
  const change = useSheetChange(() => undefined);
  const go = (to: VendorDeliverableStatus): void => {
    if (to === "rejected") return onSendBack(deliverable);
    if (to === "pending" || move.isPending) return;
    change(move, { to }, () => null);
  };
  return rights.movesFrom(status).map((to, index) => (
    <Button
      key={to}
      variant={index === 0 ? "secondary" : "ghost"}
      size="sm"
      loading={move.isPending && move.variables.to === to}
      onPress={() => go(to)}
      accessibilityLabel={`${moveLabel(status, to)}: ${title}`}
      testID={`deliverable-${to}-${id}`}
    >
      {moveLabel(status, to)}
    </Button>
  ));
}

/** Put it right, or take it off. What is accepted stays as it is. */
function Changes({ deliverable, rights, onEdit, onRemove }: DeliverableRowProps) {
  const { id, title, status } = deliverable;
  return (
    <>
      {rights.canEdit && status !== "accepted" ? (
        <Button
          variant="ghost"
          size="sm"
          icon="edit"
          onPress={() => onEdit(deliverable)}
          accessibilityLabel={`Edit: ${title}`}
          testID={`deliverable-edit-${id}`}
        >
          Edit
        </Button>
      ) : null}
      {rights.canRemove ? (
        <Button
          variant="ghost"
          size="sm"
          onPress={() => onRemove(deliverable)}
          accessibilityLabel={`Take off: ${title}`}
          testID={`deliverable-remove-${id}`}
        >
          Take off
        </Button>
      ) : null}
    </>
  );
}

/** One thing a vendor brings: what it is, for what and by when, where it stands, and what this person may do. */
export function DeliverableRow(props: DeliverableRowProps) {
  const { deliverable, rights, isFirst } = props;
  const now = new Date();
  const about = deliverableAbout(deliverable);
  const story = deliverableStory(deliverable, now);
  const hasButtons =
    rights.canEdit || rights.canRemove || rights.movesFrom(deliverable.status).length > 0;
  return (
    <View
      role="listitem"
      className={cn("gap-1.5 py-3.5", isFirst ? "pt-0.5" : "border-t border-subtle")}
      testID={`deliverable-${deliverable.id}`}
    >
      <Row gap={2.5} wrap>
        <Text weight="extrabold" className="min-w-40 flex-1">
          {deliverable.title}
        </Text>
        {deliverableChips(deliverable, now).map((chip) => (
          <StatusChip key={chip.label} {...chip} size="sm" />
        ))}
      </Row>
      {about ? <Text tone="muted">{about}</Text> : null}
      {story ? <Text>{story}</Text> : null}
      {deliverable.notes ? <Text>{deliverable.notes}</Text> : null}
      {hasButtons ? (
        <Row gap={2} wrap>
          <Steps {...props} />
          <Changes {...props} />
        </Row>
      ) : null}
    </View>
  );
}
