import { View } from "react-native";

import type { HotelImportResult, HotelImportRowError, HotelImportRowReport } from "@ampm/core";
import { DataTable, Section, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import {
  changingHeadline,
  changingRows,
  importRowName,
  IMPORT_ROWS_SHOWN,
  moreRowsText,
  outcomeLabel,
  rowProblems,
} from "./hotel-import.format";

/** The row's line in the file, as the spreadsheet numbers it. */
const line = <Row extends { readonly line: number }>(): DataTableColumn<Row> => ({
  key: "line",
  header: "Row",
  width: 70,
  render: (row) => (
    <Text weight="semibold" tone="primary" className="text-md tabular-nums">
      {row.line}
    </Text>
  ),
});

function NameCell({
  row,
  result,
}: {
  readonly row: HotelImportRowReport | undefined;
  readonly result: HotelImportResult;
}) {
  const { name, hotel } = importRowName(row, result.kind);
  return (
    <View>
      <Text className="text-md">{name}</Text>
      {hotel ? (
        <Text tone="muted" className="text-sm">
          {hotel}
        </Text>
      ) : null}
    </View>
  );
}

function MoreRows({ total }: { readonly total: number }) {
  const more = moreRowsText(total);
  return more ? (
    <Text tone="muted" className="text-sm">
      {more}
    </Text>
  ) : null;
}

function fixColumns(result: HotelImportResult): readonly DataTableColumn<HotelImportRowError>[] {
  const reports = new Map(result.rows.map((row) => [row.line, row]));
  return [
    line(),
    {
      key: "name",
      header: "Name",
      width: 180,
      render: (row) => <NameCell row={reports.get(row.line)} result={result} />,
    },
    {
      key: "wrong",
      header: "What’s wrong",
      width: 240,
      grow: true,
      render: (row) => (
        <Stack gap={1} testID={`hotel-import-rejected-${row.line}`}>
          {rowProblems(row).map((problem) => (
            <StatusMark key={problem} label={problem} tone="danger" />
          ))}
        </Stack>
      ),
    },
  ];
}

/**
 * The rows that need a look (AImport), each with what is wrong with it.
 *
 *   <RowsToFix result={result} />
 */
export function RowsToFix({ result }: { readonly result: HotelImportResult }) {
  return (
    <Stack gap={3} testID="hotel-import-to-fix">
      <TablePanel>
        <DataTable
          columns={fixColumns(result)}
          rows={result.rejected.slice(0, IMPORT_ROWS_SHOWN)}
          keyExtractor={(row) => `${row.line}`}
        />
      </TablePanel>
      <MoreRows total={result.rejected.length} />
    </Stack>
  );
}

function readyColumns(result: HotelImportResult): readonly DataTableColumn<HotelImportRowReport>[] {
  return [
    line(),
    {
      key: "name",
      header: "Name",
      width: 180,
      render: (row) => <NameCell row={row} result={result} />,
    },
    {
      key: "what",
      header: "What it does",
      width: 240,
      grow: true,
      render: (row) => (
        <View testID={`hotel-import-row-${row.line}`}>
          <Text tone="primary" className="text-md">
            {outcomeLabel(result.kind, row.outcome)}
          </Text>
          {row.changedFields.length > 0 ? (
            <Text tone="muted" className="text-sm">
              {row.changedFields.join(", ")}
            </Text>
          ) : null}
        </View>
      ),
    },
  ];
}

/**
 * The rows that add or update something, each with the columns it changes, never their values.
 *
 *   <ReadyRows result={result} />
 */
export function ReadyRows({ result }: { readonly result: HotelImportResult }) {
  const headline = changingHeadline(result);
  if (!headline) return null;
  const rows = changingRows(result);
  return (
    <Section title={headline} testID="hotel-import-ready">
      <Stack gap={3}>
        <TablePanel>
          <DataTable
            columns={readyColumns(result)}
            rows={rows.slice(0, IMPORT_ROWS_SHOWN)}
            keyExtractor={(row) => `${row.line}`}
          />
        </TablePanel>
        <MoreRows total={rows.length} />
      </Stack>
    </Section>
  );
}
