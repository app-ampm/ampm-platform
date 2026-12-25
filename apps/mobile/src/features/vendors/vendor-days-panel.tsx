import { useState } from "react";
import { View } from "react-native";

import { useConfirmVendorDays, useVendorAvailability } from "@ampm/api-client";
import { formatDayRange, type VendorAvailabilityWindow } from "@ampm/core";
import { Button, cn, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { VendorDaysSheet, type DaysTarget } from "./vendor-days-sheet";
import { PartGate } from "@/components/part-gate";
import { heardLine, vendorDaysWords } from "./vendors.format";

export interface VendorDaysPanelProps {
  readonly vendorId: string;
  readonly canWrite: boolean;
}

interface WindowProps extends VendorDaysPanelProps {
  readonly window: VendorAvailabilityWindow;
  readonly isFirst: boolean;
  readonly onEdit: () => void;
}

/** What to do about some days: say they still stand once asked again, or change them. */
function WindowActions({ vendorId, window, onEdit }: Omit<WindowProps, "isFirst" | "canWrite">) {
  const confirm = useConfirmVendorDays(vendorId);
  const send = useSheetChange(() => undefined);
  const days = formatDayRange(window.dateFrom, window.dateTo);
  return (
    <Row gap={2}>
      {window.isStale ? (
        <Button
          variant="secondary"
          size="sm"
          icon="check"
          loading={confirm.isPending}
          accessibilityLabel={`Still so for ${days}`}
          onPress={() =>
            send(confirm, window.id, () => ({ title: "Heard again today", tone: "success" }))
          }
          testID={`vendor-days-confirm-${window.id}`}
        >
          Still so
        </Button>
      ) : null}
      <Button
        variant="ghost"
        size="sm"
        icon="edit"
        accessibilityLabel={`Edit ${days}`}
        onPress={onEdit}
        testID={`vendor-days-edit-${window.id}`}
      />
    </Row>
  );
}

/** One run of days: what they said, who heard it and when, and whether to ask again before counting on it. */
function DaysWindow({ vendorId, canWrite, window, isFirst, onEdit }: WindowProps) {
  const { label, tone } = vendorDaysWords(window.status);
  const details = [window.source, window.note].filter((words) => words !== null);
  return (
    <Row
      gap={3}
      wrap
      justify="between"
      className={cn("py-2.5", !isFirst && "border-t border-subtle")}
      testID={`vendor-days-${window.id}`}
    >
      <View className="min-w-48 flex-1 gap-1">
        <Row gap={2} wrap>
          <Text weight="bold">{formatDayRange(window.dateFrom, window.dateTo)}</Text>
          <StatusChip label={label} tone={tone} size="sm" />
          {window.isStale ? <StatusChip label="Ask them again" tone="warning" size="sm" /> : null}
        </Row>
        <Text tone="muted" className="text-md">
          {heardLine(window)}
        </Text>
        {details.length > 0 ? <Text className="text-md">{details.join(". ")}</Text> : null}
      </View>
      {canWrite ? <WindowActions vendorId={vendorId} window={window} onEdit={onEdit} /> : null}
    </Row>
  );
}

function AddDaysButton({ onPress }: { readonly onPress: () => void }) {
  return (
    <Button variant="secondary" size="sm" icon="plus" onPress={onPress} testID="vendor-days-add">
      Add days
    </Button>
  );
}

/**
 * When a vendor said it is free (TW-61, GP-21): the days still to come, the soonest first, each with who heard it
 * and when. Days heard long ago ask to be checked again; that is one press once somebody has asked.
 *
 *   <VendorDaysPanel vendorId={vendor.id} canWrite={days.canWrite} />
 */
export function VendorDaysPanel({ vendorId, canWrite }: VendorDaysPanelProps) {
  const [target, setTarget] = useState<DaysTarget | null>(null);
  const days = useVendorAvailability(vendorId);
  return (
    <PartGate title="When they’re free" query={days} testID="vendor-days">
      {({ items }) => (
        <Panel
          title="When they’re free"
          trailing={canWrite ? <AddDaysButton onPress={() => setTarget("new")} /> : undefined}
          testID="vendor-days"
        >
          {items.length === 0 ? (
            <Text tone="muted">Nobody has asked them about any days to come.</Text>
          ) : (
            <Stack>
              {items.map((window, index) => (
                <DaysWindow
                  key={window.id}
                  vendorId={vendorId}
                  canWrite={canWrite}
                  window={window}
                  isFirst={index === 0}
                  onEdit={() => setTarget(window)}
                />
              ))}
            </Stack>
          )}
          <VendorDaysSheet vendorId={vendorId} target={target} onClose={() => setTarget(null)} />
        </Panel>
      )}
    </PartGate>
  );
}
