import type { HotelImportKind } from "@ampm/core";
import { Button, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { importColumnsHint, importTemplateCsv } from "./hotel-import.format";
import { importTemplateFile } from "./hotel-import.kinds";
import { importRules } from "./hotel-import.rules";
import { useCsvDownload } from "./use-csv-download";

/**
 * How a kind's file must read (TW-25), on the night card beside the form: its template to download (the
 * header row alone, marked as UTF-8), its columns, and the rules of its cells one per line.
 *
 *   <ImportColumnsHint kind="venues" />
 */
export function ImportColumnsHint({ kind }: { readonly kind: HotelImportKind }) {
  const download = useCsvDownload();
  return (
    <Panel title="How the file must read" tone="night" testID="hotel-import-columns">
      <Button
        variant="secondary"
        size="sm"
        icon="download"
        onPress={() => download(importTemplateFile(kind), importTemplateCsv(kind))}
        className="self-start"
        testID="hotel-import-template"
      >
        Download an empty file
      </Button>
      <Stack gap={1}>
        <Text variant="label" tone="muted">
          Its columns
        </Text>
        <Text className="text-md" testID="hotel-import-columns-list">
          {importColumnsHint(kind)}
        </Text>
      </Stack>
      <Stack gap={2} testID="hotel-import-rules">
        {importRules(kind).map((rule) => (
          <Text key={rule} tone="muted" className="text-md">
            {rule}
          </Text>
        ))}
      </Stack>
    </Panel>
  );
}
