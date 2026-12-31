import type { HotelImportResult } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import {
  addLabel,
  checkedNote,
  checkedTitle,
  hasChanges,
  hasRejections,
  importedNote,
  importedTitle,
} from "./hotel-import.format";
import { IMPORT_KIND_COPY } from "./hotel-import.kinds";
import { CHECK_GOOD_FOR_TEXT } from "./hotel-import.rules";

export interface ImportSideProps {
  readonly result: HotelImportResult;
  /** The chosen file's name; null for rows that were pasted. */
  readonly fileName: string | null;
  readonly pending: boolean;
  /** Adds the checked rows; left out while the check can no longer be added. */
  readonly onImport: (() => void) | undefined;
  readonly onChangeFile: () => void;
  readonly onStartAgain: () => void;
}

/** Which file was read, and the ways back to it (AImport's "rooms-jaipur-goa.csv"). */
export function ImportedFile({
  result,
  fileName,
  onChangeFile,
  onStartAgain,
}: Omit<ImportSideProps, "pending" | "onImport">) {
  return (
    <Panel title={fileName ?? "The rows you pasted"} testID="hotel-import-file">
      <FactRows
        isNarrow
        items={[
          { key: "kind", label: "Kind", value: IMPORT_KIND_COPY[result.kind].label },
          { key: "rows", label: "Rows", value: `${result.totalRows}` },
        ]}
      />
      <Text className="text-sm">
        Empty cells leave what’s there as it is. Nothing is renamed or deleted.
      </Text>
      {result.dryRun ? (
        <Row gap={2.5} wrap>
          <Button variant="secondary" size="sm" onPress={onChangeFile} testID="hotel-import-change">
            Change the file
          </Button>
          <Button variant="link" size="sm" onPress={onStartAgain} testID="hotel-import-restart">
            Start again
          </Button>
        </Row>
      ) : null}
    </Panel>
  );
}

/** The page's one ivory card after a check: how many rows are ready, and the button that adds them. */
function ReadyCard({ result, pending, onImport }: Omit<ImportSideProps, "fileName">) {
  const canAdd = onImport !== undefined && hasChanges(result);
  return (
    <Panel title={checkedTitle(result)} tone="ivory" testID="hotel-import-summary">
      <Text>{checkedNote(result)}</Text>
      {canAdd ? (
        <>
          <Text className="text-sm" testID="hotel-import-ttl">
            {CHECK_GOOD_FOR_TEXT}
          </Text>
          <Button
            variant="ink"
            fullWidth
            loading={pending}
            onPress={onImport}
            className="mt-2"
            testID="hotel-import-run"
          >
            {addLabel(result)}
          </Button>
        </>
      ) : null}
    </Panel>
  );
}

/** Once the rows are in: what was saved, and the way to the next file. */
function SavedCard({ result, onStartAgain }: Pick<ImportSideProps, "result" | "onStartAgain">) {
  const note = importedNote(result);
  return (
    <Panel title={importedTitle(result)} tone="ivory" testID="hotel-import-summary">
      {note ? <Text>{note}</Text> : null}
      <Button
        variant="ink"
        fullWidth
        onPress={onStartAgain}
        className="mt-2"
        testID="hotel-import-restart"
      >
        {hasRejections(result) ? "Check the file again" : "Import another file"}
      </Button>
    </Panel>
  );
}

/**
 * What to do about a check, beside what it found (AImport): the file it read, then how many rows are ready with the
 * button that adds them, or what was saved.
 *
 *   <ImportSide result={result} fileName="rooms.csv" pending={false} onImport={add} … />
 */
export function ImportSide(props: ImportSideProps) {
  return (
    <>
      <ImportedFile {...props} />
      {props.result.dryRun ? <ReadyCard {...props} /> : <SavedCard {...props} />}
    </>
  );
}
