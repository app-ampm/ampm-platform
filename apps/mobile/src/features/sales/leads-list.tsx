import type { LeadView } from "@ampm/core";
import { Card, Icon, ListItem, Stack, StatusChip } from "@ampm/ui";

import { LeadFlagChips } from "./lead-flag-chips";
import { formatStay, leadSummary, statusLabel, statusTone } from "./sales.format";

export interface LeadsListProps {
  /** The loaded leads, newest first. */
  readonly leads: readonly LeadView[];
  readonly onOpen: (leadId: string) => void;
  /** While picking leads for bulk assign: the picked ids, and a row's press picks or drops it. */
  readonly selection?: LeadSelection | undefined;
}

export interface LeadSelection {
  readonly selected: readonly string[];
  readonly onToggle: (leadId: string) => void;
}

/** The pick mark: a check when picked, a plus to pick; the label says which, not the icon alone. */
function PickMark({ picked }: { readonly picked: boolean }) {
  return <Icon name={picked ? "check-circle" : "plus"} tone={picked ? "primary" : "muted"} />;
}

/** The stay and the source as one data line: "12–14 FEB 2027 · Website". */
function rowMeta(lead: LeadView): string {
  return [formatStay(lead.tentativeDateFrom, lead.tentativeDateTo), lead.source.name]
    .filter(Boolean)
    .join(" · ");
}

/** The stage as a chip, the flags under it. */
function RowChips({ lead }: { readonly lead: LeadView }) {
  return (
    <Stack gap={1} align="end">
      <StatusChip label={statusLabel(lead.status)} tone={statusTone(lead.status)} size="sm" />
      <LeadFlagChips lead={lead} />
    </Stack>
  );
}

/**
 * The pipeline on a phone: one glass panel of lead rows, newest first, each with its contact, stay
 * and source, and its stage as a chip. Each row opens the lead, or, while leads are being picked for
 * bulk assign, picks it.
 *
 *   <LeadsList leads={page.items} onOpen={openLead} />
 */
export function LeadsList({ leads, onOpen, selection }: LeadsListProps) {
  return (
    <Card padding="sm" testID="leads-list">
      <Stack gap={2}>
        {leads.map((lead) => {
          const picked = selection?.selected.includes(lead.id) ?? false;
          const summary = `Lead from ${lead.name}: ${leadSummary(lead)}`;
          return (
            <ListItem
              key={lead.id}
              title={lead.name}
              subtitle={lead.email ?? lead.phone ?? "No contact"}
              meta={rowMeta(lead)}
              leading={selection ? <PickMark picked={picked} /> : undefined}
              trailing={<RowChips lead={lead} />}
              onPress={() => (selection ? selection.onToggle(lead.id) : onOpen(lead.id))}
              accessibilityLabel={selection ? `${picked ? "Picked" : "Pick"}. ${summary}` : summary}
              testID={`lead-row-${lead.id}`}
            />
          );
        })}
      </Stack>
    </Card>
  );
}
