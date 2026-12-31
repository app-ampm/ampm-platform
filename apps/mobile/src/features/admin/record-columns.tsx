import { useState, type ReactNode } from "react";
import { Platform, View } from "react-native";

import { Columns, Stack, useLayoutAt } from "@ampm/ui";

import { StaysInView } from "@/components/stays-in-view";

/**
 * Whether a record opens beside its list: from 1280 in a browser, where the column stays in the window. In the app it
 * would move away with the page, so there and below 1280 it opens on a sheet.
 */
const useIsBeside = (): boolean => useLayoutAt("xl") && Platform.OS === "web";

export interface PickedRecord<Row> {
  /** The one beside the list, the newest until another is picked; null where records open on a sheet. */
  readonly beside: Row | null;
  /** The one on the sheet. */
  readonly onSheet: Row | null;
  /** A row was pressed. */
  readonly pick: (row: Row) => void;
  /** Opens the sheet, whatever the width. */
  readonly openSheet: (row: Row) => void;
  readonly closeSheet: () => void;
}

/**
 * Which record of a list of them is looked at (AHistory): beside the list, or on a sheet.
 *
 *   const picked = usePickedRecord(page.items);
 *   <DataTable rows={page.items} onRowPress={picked.pick} selectedKey={picked.beside?.id} />
 */
export function usePickedRecord<Row extends { readonly id: string }>(
  rows: readonly Row[],
): PickedRecord<Row> {
  const isBeside = useIsBeside();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [onSheet, setOnSheet] = useState<Row | null>(null);
  return {
    beside: isBeside ? (rows.find(({ id }) => id === pickedId) ?? rows[0] ?? null) : null,
    onSheet,
    pick: (row) => (isBeside ? setPickedId(row.id) : setOnSheet(row)),
    openSheet: setOnSheet,
    closeSheet: () => setOnSheet(null),
  };
}

export interface RecordColumnsProps {
  /** The list. */
  readonly children: ReactNode;
  /** The record that is open, where it stands beside the list. */
  readonly beside: ReactNode;
  /** What is true of every record: under the open one, and last on a narrower page. */
  readonly note?: ReactNode;
}

/**
 * A list of records with the open one beside it (AHistory), or one under another where there is no room for both.
 *
 *   <RecordColumns beside={<AuditEventPanel … />} note={<NotePanel … />}><AuditEventsTable … /></RecordColumns>
 */
export function RecordColumns({ children, beside, note }: RecordColumnsProps) {
  const isBeside = useIsBeside();
  if (!isBeside) {
    return (
      <Stack gap={9}>
        {children}
        {note}
      </Stack>
    );
  }
  return (
    <Columns ratios={[1.7, 1]} at="xl" gap={12}>
      {children}
      <StaysInView>
        <View className="gap-6">
          {beside}
          {note}
        </View>
      </StaysInView>
    </Columns>
  );
}
