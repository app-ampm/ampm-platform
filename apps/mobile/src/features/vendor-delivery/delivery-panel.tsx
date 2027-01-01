import { useState } from "react";
import { View } from "react-native";

import { useVendorDelivery } from "@ampm/api-client";
import type {
  VendorDeliverable,
  VendorDelivery,
  VendorOptionItem,
  WeddingProjectStaffView,
} from "@ampm/core";
import { Button, Section, Text } from "@ampm/ui";

import { PartGate } from "@/components/part-gate";

import type { DeliverableTarget } from "./deliverable-form";
import { DeliverableRow, type DeliverableRowProps } from "./deliverable-row";
import { DeliverableSheet } from "./deliverable-sheet";
import { deliverySoFar } from "./deliverables.format";
import { FinishVendor } from "./finish-vendor";
import { RemoveDeliverableSheet } from "./remove-deliverable-sheet";
import { SendBackSheet } from "./send-back-sheet";
import { useDeliveryPermissions } from "./use-delivery-permissions";

const TITLE = "What they bring";

export interface DeliveryPanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
}

interface LoadedProps extends DeliveryPanelProps {
  readonly delivery: VendorDelivery;
}

const AddDeliverable = ({ onPress }: { readonly onPress: () => void }) => (
  <Button
    variant="link"
    size="sm"
    onPress={onPress}
    accessibilityLabel="Add something they bring"
    testID="deliverable-add"
  >
    Add
  </Button>
);

type Asks = Pick<DeliverableRowProps, "onEdit" | "onSendBack" | "onRemove">;

/** How far it has come, and each thing with what may be done about it. */
function Deliverables({ wedding, option, delivery, ...asks }: LoadedProps & Asks) {
  const rights = useDeliveryPermissions(wedding, option);
  return (
    <>
      <Text tone="muted" className="text-md">
        {deliverySoFar(delivery)}
      </Text>
      {delivery.items.length > 0 ? (
        <View accessibilityRole="list" className="border-b border-subtle">
          {delivery.items.map((deliverable) => (
            <DeliverableRow
              key={deliverable.id}
              projectId={wedding.id}
              optionId={option.id}
              {...{ deliverable, rights, ...asks }}
            />
          ))}
        </View>
      ) : null}
      <FinishVendor projectId={wedding.id} {...{ option, delivery }} canFinish={rights.canFinish} />
    </>
  );
}

/** The list, and what its buttons open over the page. */
function LoadedDelivery(props: LoadedProps) {
  const { wedding, option } = props;
  const { canAdd } = useDeliveryPermissions(wedding, option);
  const [target, setTarget] = useState<DeliverableTarget | null>(null);
  const [toPutRight, setToPutRight] = useState<VendorDeliverable | null>(null);
  const [leaving, setLeaving] = useState<VendorDeliverable | null>(null);
  const on = { projectId: wedding.id, optionId: option.id };
  return (
    <Section
      title={TITLE}
      trailing={canAdd ? <AddDeliverable onPress={() => setTarget("new")} /> : undefined}
      testID="vendor-delivery"
    >
      <Deliverables
        {...props}
        onEdit={setTarget}
        onSendBack={setToPutRight}
        onRemove={setLeaving}
      />
      <DeliverableSheet
        projectId={wedding.id}
        {...{ option, target }}
        onClose={() => setTarget(null)}
      />
      <SendBackSheet {...on} deliverable={toPutRight} onClose={() => setToPutRight(null)} />
      <RemoveDeliverableSheet {...on} deliverable={leaving} onClose={() => setLeaving(null)} />
    </Section>
  );
}

/**
 * What a vendor brings to a wedding, from the day the family chose it (TW-63, D-335): each thing with its day and where
 * it stands, the team's own list. Whoever has no part in it is not even asked for it.
 *
 *   <DeliveryPanel wedding={wedding} option={option} />
 */
export function DeliveryPanel({ wedding, option }: DeliveryPanelProps) {
  const { canRead } = useDeliveryPermissions(wedding, option);
  const delivery = useVendorDelivery(wedding.id, option.id, { enabled: canRead });
  if (!canRead) return null;
  return (
    <PartGate isPlain title={TITLE} query={delivery} testID="vendor-delivery">
      {(it) => <LoadedDelivery {...{ wedding, option }} delivery={it} />}
    </PartGate>
  );
}
