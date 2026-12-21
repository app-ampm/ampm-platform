import { useState } from "react";

import type { ReferenceLeadSource } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { LeadSourceSheet, type LeadSourceSheetMode } from "./lead-source-sheet";
import { ListChip } from "./list-chip";
import { choiceSummary, leadCountLabel, RETIRED_NOTE } from "./reference-data.format";

export interface LeadSourcesPanelProps {
  readonly sources: readonly ReferenceLeadSource[];
  /** Whether the reader may change them (the Super Admin); Finance reads only. */
  readonly canEdit: boolean;
}

/**
 * How leads find AMPM (Admin-Lists, TW-93, D-237): what Sales picks for a new lead, as pills. The Super
 * Admin adds one, or opens one to rename it or stop offering it.
 *
 *   <LeadSourcesPanel sources={view.leadSources} canEdit={canEdit} />
 */
export function LeadSourcesPanel({ sources, canEdit }: LeadSourcesPanelProps) {
  const [mode, setMode] = useState<LeadSourceSheetMode>(null);
  return (
    <Panel title="How leads find us" testID="lead-sources-panel">
      <Text tone="muted">Sales picks one for each new lead, and the reports count them</Text>
      <Row gap={2} wrap className="pt-1">
        {sources.map((source) => (
          <ListChip
            key={source.id}
            label={source.name}
            isRetired={!source.isActive}
            onPress={canEdit ? () => setMode({ kind: "edit", source }) : undefined}
            accessibilityLabel={choiceSummary(
              source.name,
              source.isActive,
              leadCountLabel(source.leadCount),
            )}
            testID={`lead-source-${source.sourceKey}`}
          />
        ))}
        {canEdit ? (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={() => setMode({ kind: "add" })}
            testID="lead-source-add"
          >
            Add
          </Button>
        ) : null}
      </Row>
      {sources.some((source) => !source.isActive) ? (
        <Text tone="muted" className="text-md">
          {RETIRED_NOTE}
        </Text>
      ) : null}
      <LeadSourceSheet mode={mode} onClose={() => setMode(null)} />
    </Panel>
  );
}
