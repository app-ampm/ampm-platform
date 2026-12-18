import { useState } from "react";

import type { ReferenceLeadSource } from "@ampm/core";
import { Button, Card, ListItem, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { LeadSourceSheet, type LeadSourceSheetMode } from "./lead-source-sheet";
import { activeChip, leadCountLabel } from "./reference-data.format";

export interface LeadSourcesPanelProps {
  readonly sources: readonly ReferenceLeadSource[];
  /** Whether the reader may change them (the Super Admin); Finance reads only. */
  readonly canEdit: boolean;
}

function SourceRow({
  source,
  onOpen,
}: {
  readonly source: ReferenceLeadSource;
  readonly onOpen: (() => void) | undefined;
}) {
  const chip = activeChip(source.isActive);
  return (
    <ListItem
      title={source.name}
      subtitle={`${source.sourceKey} · ${leadCountLabel(source.leadCount)}`}
      trailing={
        <Row gap={1}>
          {source.isSystem ? <StatusChip label="Platform" tone="info" size="sm" /> : null}
          <StatusChip label={chip.label} tone={chip.tone} size="sm" />
        </Row>
      }
      showChevron={onOpen !== undefined}
      onPress={onOpen}
      accessibilityLabel={`${source.name}, ${chip.label}, ${leadCountLabel(source.leadCount)}`}
      testID={`lead-source-${source.sourceKey}`}
    />
  );
}

/**
 * The lead sources Sales file leads under (TW-93, D-237): each with its key and how many leads it holds.
 * The Super Admin adds one, or opens one to rename or retire it.
 */
export function LeadSourcesPanel({ sources, canEdit }: LeadSourcesPanelProps) {
  const [mode, setMode] = useState<LeadSourceSheetMode>(null);
  return (
    <Stack gap={3} testID="lead-sources-panel">
      <Row justify="between" align="center" gap={2}>
        <Text tone="muted">Sales pick one on New lead; the pipeline filters by it.</Text>
        {canEdit ? (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={() => setMode({ kind: "add" })}
            testID="lead-source-add"
          >
            Add lead source
          </Button>
        ) : null}
      </Row>
      <Card padding="sm">
        {sources.map((source) => (
          <SourceRow
            key={source.id}
            source={source}
            onOpen={canEdit ? () => setMode({ kind: "edit", source }) : undefined}
          />
        ))}
      </Card>
      <LeadSourceSheet mode={mode} onClose={() => setMode(null)} />
    </Stack>
  );
}
