import { useState } from "react";

import type { ReferenceLeadSource } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { ChoiceRows } from "./choice-rows";
import { LeadSourceSheet, type LeadSourceSheetMode } from "./lead-source-sheet";
import { choiceSummary, leadCountLabel } from "./reference-data.format";

export interface LeadSourcesPanelProps {
  readonly sources: readonly ReferenceLeadSource[];
  /** Whether the reader may change them (the Super Admin); Finance reads only. */
  readonly canEdit: boolean;
}

/**
 * How leads find AMPM (ALists, TW-93, D-237): what Sales picks for a new lead. The Super Admin adds one, or opens one
 * to rename it or stop offering it.
 *
 *   <LeadSourcesPanel sources={view.leadSources} canEdit={canEdit} />
 */
export function LeadSourcesPanel({ sources, canEdit }: LeadSourcesPanelProps) {
  const [mode, setMode] = useState<LeadSourceSheetMode>(null);
  const open = (id: string): void => {
    const source = sources.find((each) => each.id === id);
    if (source) setMode({ kind: "edit", source });
  };
  return (
    <Panel title="How leads find us" testID="lead-sources-panel">
      <Text className="text-md">
        Sales picks one for each new lead, and the reports count them.
      </Text>
      <ChoiceRows
        rows={sources.map(({ id, sourceKey, name, isActive, leadCount }) => ({
          id,
          name,
          detail: leadCountLabel(leadCount),
          isRetired: !isActive,
          spoken: choiceSummary(name, isActive, leadCountLabel(leadCount)),
          testID: `lead-source-${sourceKey}`,
        }))}
        onOpen={canEdit ? open : undefined}
      />
      {canEdit ? (
        <Button
          variant="secondary"
          fullWidth
          onPress={() => setMode({ kind: "add" })}
          testID="lead-source-add"
        >
          Add one
        </Button>
      ) : null}
      <LeadSourceSheet mode={mode} onClose={() => setMode(null)} />
    </Panel>
  );
}
