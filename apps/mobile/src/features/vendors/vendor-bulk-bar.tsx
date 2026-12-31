import { useState } from "react";
import { View } from "react-native";

import { useChangeVendorStatuses } from "@ampm/api-client";
import { VENDOR_STATUS_CHANGE_MAX, type VendorListItem, type VendorStatus } from "@ampm/core";
import { Button, Card, Row, Select, Text, type ToastOptions } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { VENDOR_STATUS_OPTIONS, vendorStatusWords } from "./vendors.format";

export interface VendorBulkBarProps {
  readonly picked: readonly string[];
  /** The vendors on screen, for "Pick all of them". */
  readonly shown: readonly VendorListItem[];
  readonly onPick: (ids: readonly string[]) => void;
  /** After they changed, or on Cancel: the list stops picking. */
  readonly onDone: () => void;
}

const vendorsOf = (count: number): string => (count === 1 ? "1 vendor" : `${count} vendors`);

function changedToast(changed: number, status: VendorStatus): ToastOptions {
  const words = vendorStatusWords(status).label;
  return changed === 0
    ? { title: `They were “${words}” already`, tone: "info" }
    : { title: `${vendorsOf(changed)} changed to “${words}”`, tone: "success" };
}

/** What is picked, and the way to pick every vendor on screen, as many as one change takes. */
function Picked({ picked, shown, onPick }: Omit<VendorBulkBarProps, "onDone">) {
  const all = shown.slice(0, VENDOR_STATUS_CHANGE_MAX).map(({ id }) => id);
  const areAllPicked = all.every((id) => picked.includes(id));
  return (
    <View className="min-w-40 flex-1">
      <Text variant="label" tone="body" testID="vendors-bulk-count">
        {picked.length === 0 ? "Pick the vendors to change" : `${picked.length} picked`}
      </Text>
      <Row>
        <Button
          variant="link"
          size="sm"
          onPress={() => onPick(areAllPicked ? [] : all)}
          testID="vendors-bulk-all"
        >
          {areAllPicked ? "Pick none" : `Pick all ${all.length} shown`}
        </Button>
      </Row>
    </View>
  );
}

/** The status chosen for them, and the change itself. */
function useBulkChange({ picked, onDone }: Pick<VendorBulkBarProps, "picked" | "onDone">) {
  const [status, setStatus] = useState<VendorStatus | null>(null);
  const change = useChangeVendorStatuses();
  const send = useSheetChange(onDone);
  const isTooMany = picked.length > VENDOR_STATUS_CHANGE_MAX;
  const submit = (): void => {
    if (status === null || change.isPending) return;
    send(change, { vendorIds: [...picked], status }, ({ changed }) =>
      changedToast(changed, status),
    );
  };
  const canSubmit = picked.length > 0 && status !== null && !isTooMany;
  return { status, setStatus, isTooMany, canSubmit, isPending: change.isPending, submit };
}

/**
 * One status for many vendors (TW-60, AC-23.3): the picked ones, where AMPM now stands with them, and Change. All
 * of them change, or none does.
 *
 *   <VendorBulkBar picked={ids} shown={vendors.items} onPick={setPicked} onDone={stopPicking} />
 */
export function VendorBulkBar({ onDone, ...picking }: VendorBulkBarProps) {
  const bulk = useBulkChange({ picked: picking.picked, onDone });
  return (
    <Card padding="sm" testID="vendors-bulk-bar">
      <Row gap={3} wrap align="end">
        <Picked {...picking} />
        <View className="min-w-48 flex-1 md:w-64 md:flex-none">
          <Select
            label="Change to"
            value={bulk.status}
            options={VENDOR_STATUS_OPTIONS}
            onChange={bulk.setStatus}
            placeholder="Where we stand"
            errorText={bulk.isTooMany ? `${VENDOR_STATUS_CHANGE_MAX} at most at once` : undefined}
            testID="vendors-bulk-status"
          />
        </View>
        <Button
          size="sm"
          disabled={!bulk.canSubmit}
          loading={bulk.isPending}
          onPress={bulk.submit}
          testID="vendors-bulk-change"
        >
          Change
        </Button>
        <Button variant="link" size="sm" onPress={onDone} testID="vendors-bulk-cancel">
          Cancel
        </Button>
      </Row>
    </Card>
  );
}
