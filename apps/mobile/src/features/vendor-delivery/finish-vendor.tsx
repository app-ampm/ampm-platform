import { useState } from "react";

import { useFinishVendor } from "@ampm/api-client";
import { vendorFinishFault, type VendorDelivery, type VendorOptionItem } from "@ampm/core";
import { Button, ConfirmSheet, Row, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { finishedLine } from "./deliverables.format";

export interface FinishVendorProps {
  readonly projectId: string;
  readonly option: VendorOptionItem;
  readonly delivery: VendorDelivery;
  /** The wedding's Project Manager, who alone says it. */
  readonly canFinish: boolean;
}

/** Asks first: there is no way back. */
function FinishSheet({
  projectId,
  option,
  isOpen,
  onClose,
}: Pick<FinishVendorProps, "projectId" | "option"> & {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) {
  const finish = useFinishVendor(projectId, option.id);
  const change = useSheetChange(onClose);
  const { name } = option.vendor;
  const submit = (): void => {
    if (finish.isPending) return;
    change(finish, undefined, () => ({ title: `${name} is finished`, tone: "success" }));
  };
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onClose}
      title={`Is ${name} done?`}
      description="Everything they were to bring is accepted. The list can’t be changed after this. What AMPM still owes them can still be paid."
      confirmLabel="They’re done"
      cancelLabel="Not yet"
      loading={finish.isPending}
      onConfirm={submit}
      testID="finish-vendor-sheet"
    />
  );
}

/**
 * Says that a vendor is finished, once everything it brings is accepted and its contract is signed (TW-63, D-335);
 * before that, what is still missing, and after it, who said so and when.
 *
 *   <FinishVendor projectId={wedding.id} option={option} delivery={delivery} canFinish={rights.canFinish} />
 */
export function FinishVendor({ projectId, option, delivery, canFinish }: FinishVendorProps) {
  const [isAsking, setAsking] = useState(false);
  const { items, finished } = delivery;
  if (finished)
    return (
      <Text tone="muted" className="text-md">
        {finishedLine(finished, new Date())}
      </Text>
    );
  if (!canFinish || items.length === 0) return null;
  const fault = vendorFinishFault(
    option.status,
    items.map(({ status }) => status),
  );
  if (fault) {
    return (
      <Text tone="muted" className="text-md">{`You can say they’re done later. ${fault}.`}</Text>
    );
  }
  return (
    <>
      <Row>
        <Button icon="check" onPress={() => setAsking(true)} testID="finish-vendor">
          They’re done
        </Button>
      </Row>
      <FinishSheet {...{ projectId, option }} isOpen={isAsking} onClose={() => setAsking(false)} />
    </>
  );
}
