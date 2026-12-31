import type { HotelImportResult } from "@ampm/core";
import { Button, Section, Stack, Text } from "@ampm/ui";

import { PageFigures } from "@/components/page-figures";

import { hasRejections, importFigures } from "./hotel-import.format";
import { ReadyRows, RowsToFix } from "./hotel-import-rows";
import { importReportFile } from "./hotel-import.kinds";
import { importReportCsv } from "./hotel-import.report";
import { useCsvDownload } from "./use-csv-download";

function DownloadReport({ result }: { readonly result: HotelImportResult }) {
  const download = useCsvDownload();
  return (
    <Button
      variant="link"
      onPress={() => download(importReportFile(result.kind), importReportCsv(result))}
      testID="hotel-import-report"
    >
      Download the list
    </Button>
  );
}

export interface ImportResultProps {
  readonly result: HotelImportResult;
  /** The file has changed since this check, so it is of the file as it was before. */
  readonly isStale: boolean;
}

/**
 * What a check found, or what an import saved (AImport, TW-25): the figures, the rows to fix with what is wrong in each,
 * and the rows that change something, with their columns. Rows that are the same as AMPM's are counted, not listed; the
 * downloaded list has every row. Once the file changes, it says it is of the file as it was.
 *
 *   <ImportResult result={result} isStale={false} />
 */
export function ImportResult({ result, isStale }: ImportResultProps) {
  return (
    <Stack gap={9} testID="hotel-import-result">
      <Section
        title={result.dryRun ? "What we found" : "What was saved"}
        trailing={
          result.rows.length + result.rejected.length > 0 ? (
            <DownloadReport result={result} />
          ) : undefined
        }
      >
        <Stack gap={5}>
          {isStale ? (
            <Text tone="muted" testID="hotel-import-result-stale">
              This is of the file as it was before your last change. Check it again to see it as it
              is now.
            </Text>
          ) : null}
          <PageFigures figures={importFigures(result)} testID="hotel-import-figures" />
          {hasRejections(result) ? <RowsToFix result={result} /> : null}
        </Stack>
      </Section>
      <ReadyRows result={result} />
    </Stack>
  );
}
