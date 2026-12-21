import { View } from "react-native";

import type { HotelImportResult, HotelImportRowError, HotelImportRowReport } from "@ampm/core";
import { Button, Card, DataTable, Icon, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { Panel } from "@/components/panel";

import {
  addLabel,
  changingHeadline,
  changingRows,
  checkedNote,
  checkedTitle,
  hasChanges,
  hasRejections,
  importedNote,
  importedTitle,
  importRowName,
  IMPORT_ROWS_SHOWN,
  moreRowsText,
  outcomeLabel,
  rowProblems,
} from "./hotel-import.format";
import { importReportFile } from "./hotel-import.kinds";
import { importReportCsv } from "./hotel-import.report";
import { useCsvDownload } from "./use-csv-download";

/** The row's line in the file, as the spreadsheet numbers it. */
const line = <Row extends { readonly line: number }>(): DataTableColumn<Row> => ({
  key: "line",
  header: "Row",
  width: 70,
  render: (row) => (
    <Text weight="bold" className="tabular-nums">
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
      <Text weight="extrabold">{name}</Text>
      {hotel ? (
        <Text tone="muted" className="text-md">
          {hotel}
        </Text>
      ) : null}
    </View>
  );
}

function fixColumns(result: HotelImportResult): readonly DataTableColumn<HotelImportRowError>[] {
  const reports = new Map(result.rows.map((row) => [row.line, row]));
  return [
    line(),
    {
      key: "name",
      header: "Name",
      width: 200,
      render: (row) => <NameCell row={reports.get(row.line)} result={result} />,
    },
    {
      key: "wrong",
      header: "What’s wrong",
      width: 260,
      grow: true,
      render: (row) => (
        <View testID={`hotel-import-rejected-${row.line}`}>
          {rowProblems(row).map((problem) => (
            <Text key={problem}>{problem}</Text>
          ))}
        </View>
      ),
    },
  ];
}

/** The rows that need a look (the board's "Fix these"): each with what is wrong, and the list to keep. */
function RowsToFix({ result }: { readonly result: HotelImportResult }) {
  const download = useCsvDownload();
  const more = moreRowsText(result.rejected.length);
  return (
    <Panel
      title="Fix these"
      trailing={
        <Button
          variant="secondary"
          size="sm"
          icon="download"
          onPress={() => download(importReportFile(result.kind), importReportCsv(result))}
          testID="hotel-import-report"
        >
          Download the list
        </Button>
      }
      testID="hotel-import-to-fix"
    >
      <View className="-mx-3">
        <DataTable
          columns={fixColumns(result)}
          rows={result.rejected.slice(0, IMPORT_ROWS_SHOWN)}
          keyExtractor={(row) => `${row.line}`}
        />
      </View>
      {more ? <Text tone="muted">{more}</Text> : null}
      <Text tone="muted" className="text-md">
        Fix them in your spreadsheet, then check the file again.
      </Text>
    </Panel>
  );
}

function readyColumns(result: HotelImportResult): readonly DataTableColumn<HotelImportRowReport>[] {
  return [
    line(),
    {
      key: "name",
      header: "Name",
      width: 200,
      render: (row) => <NameCell row={row} result={result} />,
    },
    {
      key: "what",
      header: "What it does",
      width: 260,
      grow: true,
      render: (row) => (
        <View testID={`hotel-import-row-${row.line}`}>
          <Text weight="bold">{outcomeLabel(result.kind, row.outcome)}</Text>
          {row.changedFields.length > 0 ? (
            <Text tone="muted" className="text-md">
              {row.changedFields.join(", ")}
            </Text>
          ) : null}
        </View>
      ),
    },
  ];
}

/** The rows that add or update something, each with the columns it changes, never their values. */
function ReadyRows({ result }: { readonly result: HotelImportResult }) {
  const download = useCsvDownload();
  const headline = changingHeadline(result);
  if (!headline) return null;
  const rows = changingRows(result);
  const more = moreRowsText(rows.length);
  return (
    <Panel
      title={headline}
      trailing={
        hasRejections(result) ? undefined : (
          <Button
            variant="secondary"
            size="sm"
            icon="download"
            onPress={() => download(importReportFile(result.kind), importReportCsv(result))}
            testID="hotel-import-report"
          >
            Download the list
          </Button>
        )
      }
      testID="hotel-import-ready"
    >
      <View className="-mx-3">
        <DataTable
          columns={readyColumns(result)}
          rows={rows.slice(0, IMPORT_ROWS_SHOWN)}
          keyExtractor={(row) => `${row.line}`}
        />
      </View>
      {more ? <Text tone="muted">{more}</Text> : null}
    </Panel>
  );
}

/** The band over a check: gold, with the one button that adds the ready rows, while there is any. */
function CheckedBanner({ result, pending, onImport }: Omit<ImportResultProps, "isStale">) {
  const canAdd = onImport !== undefined && hasChanges(result);
  return (
    <ActionBanner
      icon={hasRejections(result) ? "alert-triangle" : "check-circle"}
      title={checkedTitle(result)}
      action={
        canAdd ? (
          <Button variant="ink" loading={pending} onPress={onImport} testID="hotel-import-run">
            {addLabel(result)}
          </Button>
        ) : undefined
      }
      testID="hotel-import-summary"
    >
      {checkedNote(result)}
    </ActionBanner>
  );
}

/** The band once the rows are in: deep peacock, for what is settled. */
function SavedBanner({ result }: { readonly result: HotelImportResult }) {
  const note = importedNote(result);
  return (
    <Card
      tone={result.applied ? "peacock" : "night"}
      className="flex-row items-center gap-3.5 rounded-xl p-4.5 md:rounded-2xl md:px-5.5"
      testID="hotel-import-summary"
    >
      <Icon name={result.applied ? "check-circle" : "info"} size="lg" />
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" className="text-lg">
          {importedTitle(result)}
        </Text>
        {note ? <Text>{note}</Text> : null}
      </View>
    </Card>
  );
}

export interface ImportResultProps {
  readonly result: HotelImportResult;
  /** The file has changed since this check, so it is of the file as it was before. */
  readonly isStale: boolean;
  readonly pending: boolean;
  /** Adds the checked rows; left out while the check can no longer be added. */
  readonly onImport?: (() => void) | undefined;
}

/**
 * What a check found, or what an import saved (Admin-Import, TW-25): the band that says so, with the one
 * button that adds the ready rows; the rows to fix with what is wrong in each; and the rows that change
 * something, with their columns. Rows that are the same as AMPM's are counted, not listed; the downloaded
 * list has every row. Once the file changes, it says it is of the file as it was.
 *
 *   <ImportResult result={result} isStale={false} pending={pending} onImport={add} />
 */
export function ImportResult({ result, isStale, pending, onImport }: ImportResultProps) {
  return (
    <Stack gap={4.5} testID="hotel-import-result">
      {isStale ? (
        <Text tone="muted" testID="hotel-import-result-stale">
          This is of the file as it was before your last change. Check it again to see it as it is
          now.
        </Text>
      ) : result.dryRun ? (
        <CheckedBanner result={result} pending={pending} onImport={onImport} />
      ) : (
        <SavedBanner result={result} />
      )}
      {hasRejections(result) ? <RowsToFix result={result} /> : null}
      <ReadyRows result={result} />
    </Stack>
  );
}
