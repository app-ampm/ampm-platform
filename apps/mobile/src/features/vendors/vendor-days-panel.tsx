import { useState } from "react";
import { View } from "react-native";

import { useConfirmVendorDays, useVendorAvailability } from "@ampm/api-client";
import { formatDayRange, type VendorAvailabilityWindow } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PartGate } from "@/components/part-gate";
import { StatusMark } from "@/components/status-mark";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { VendorDaysSheet, type DaysTarget } from "./vendor-days-sheet";
import { heardLine, vendorDaysWords } from "./vendors.format";

export interface VendorDaysPanelProps {
  readonly vendorId: string;
  readonly canWrite: boolean;
}

interface WindowProps extends VendorDaysPanelProps {
  readonly window: VendorAvailabilityWindow;
  readonly onEdit: () => void;
}

/** What to do about some days: say they still stand once asked again, or change them. */
function WindowActions({ vendorId, window, onEdit }: Omit<WindowProps, "canWrite">) {
  const confirm = useConfirmVendorDays(vendorId);
  const send = useSheetChange(() => undefined);
  const days = formatDayRange(window.dateFrom, window.dateTo);
  return (
    <Row gap={5}>
      {window.isStale ? (
        <Button
          variant="link"
          size="sm"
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
        variant="link"
        size="sm"
        accessibilityLabel={`Edit ${days}`}
        onPress={onEdit}
        testID={`vendor-days-edit-${window.id}`}
      >
        Edit
      </Button>
    </Row>
  );
}

/** One run of days: what they said, who heard it and when, and whether to ask again before counting on it. */
function DaysWindow({ vendorId, canWrite, window, onEdit }: WindowProps) {
  const details = [window.source, window.note].filter((words) => words !== null);
  return (
    <View
      role="listitem"
      className="gap-1 border-t border-subtle py-3"
      testID={`vendor-days-${window.id}`}
    >
      <Row gap={3} wrap justify="between">
        <Text weight="semibold" tone="primary" className="shrink text-md">
          {formatDayRange(window.dateFrom, window.dateTo)}
        </Text>
        <StatusMark {...vendorDaysWords(window.status)} />
      </Row>
      {window.isStale ? <StatusMark label="Ask them again" tone="danger" /> : null}
      <Text tone="muted" className="text-sm">
        {heardLine(window)}
      </Text>
      {details.length > 0 ? <Text className="text-sm">{details.join(". ")}</Text> : null}
      {canWrite ? <WindowActions vendorId={vendorId} window={window} onEdit={onEdit} /> : null}
    </View>
  );
}

function AddDaysButton({ onPress }: { readonly onPress: () => void }) {
  return (
    <Button variant="link" size="sm" onPress={onPress} testID="vendor-days-add">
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
            <View role="list" className="border-b border-subtle">
              {items.map((window) => (
                <DaysWindow
                  key={window.id}
                  vendorId={vendorId}
                  canWrite={canWrite}
                  window={window}
                  onEdit={() => setTarget(window)}
                />
              ))}
            </View>
          )}
          <VendorDaysSheet vendorId={vendorId} target={target} onClose={() => setTarget(null)} />
        </Panel>
      )}
    </PartGate>
  );
}
