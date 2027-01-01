import { documentTypeLabel, HOTEL_DOCUMENT_TYPES } from "@ampm/core";
import { Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { documentCount, documentTypeTakes } from "./hotel-documents.format";

export interface DocumentsGuidePanelProps {
  /** How many files the hotel holds, once the list has loaded. */
  readonly count: number | undefined;
}

/**
 * Beside a hotel's files: what each kind takes, as the upload checks it (D-187 §3), that
 * Word files are refused, and how close the hotel is to its 100 files.
 *
 *   <DocumentsGuidePanel count={documents.data?.length} />
 */
export function DocumentsGuidePanel({ count }: DocumentsGuidePanelProps) {
  return (
    <Panel title="What you can upload" testID="documents-guide">
      <FactRows
        isNarrow
        items={HOTEL_DOCUMENT_TYPES.map((type) => ({
          key: type,
          label: documentTypeLabel(type),
          value: documentTypeTakes(type),
        }))}
      />
      <Text tone="muted" className="text-md">
        Save a Word file as a PDF first. Office files download when you open them.
      </Text>
      {count !== undefined ? (
        <Text tone="muted" className="text-md" testID="documents-count">
          {documentCount(count)}
        </Text>
      ) : null}
    </Panel>
  );
}
