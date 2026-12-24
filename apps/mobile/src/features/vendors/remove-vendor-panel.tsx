import { useState } from "react";

import { useRemoveVendor } from "@ampm/api-client";
import type { VendorProfile } from "@ampm/core";
import { Button, ConfirmSheet, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface RemoveVendorPanelProps {
  readonly vendor: Pick<VendorProfile, "id" | "name">;
  /** Once they are off the list: the page is theirs, so it leaves. */
  readonly onRemoved: () => void;
}

/**
 * Takes a vendor off AMPM's list, asking first. One AMPM may work with again is better set to "Not now".
 *
 *   <RemoveVendorPanel vendor={vendor} onRemoved={() => router.replace("/vendors")} />
 */
export function RemoveVendorPanel({ vendor, onRemoved }: RemoveVendorPanelProps) {
  const [isAsking, setAsking] = useState(false);
  const remove = useRemoveVendor();
  const send = useSheetChange(onRemoved);
  return (
    <Panel title="Take them off the list" tone="night" testID="vendor-remove">
      <Text tone="muted">
        For one written down twice, or by mistake. If AMPM may work with them again, choose “Not
        now” above instead.
      </Text>
      <Row>
        <Button
          variant="secondary"
          size="sm"
          icon="trash"
          onPress={() => setAsking(true)}
          testID="vendor-remove-ask"
        >
          Take them off
        </Button>
      </Row>
      <ConfirmSheet
        open={isAsking}
        onClose={() => setAsking(false)}
        title={`Take ${vendor.name} off the list?`}
        description="Nobody on the team finds them any more, with their pictures, their days and who to ring."
        confirmLabel="Take them off"
        destructive
        loading={remove.isPending}
        onConfirm={() =>
          send(remove, vendor.id, () => ({
            title: `${vendor.name} is off the list`,
            tone: "success",
          }))
        }
        testID="vendor-remove-confirm"
      />
    </Panel>
  );
}
