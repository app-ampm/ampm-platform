import type { LeadView } from "@ampm/core";
import { Avatar, Card, Icon, ListItem, StatusChip, type PageLink } from "@ampm/ui";

import { leadCardLabel, leadSignals } from "./lead-signals";
import { leadPlan, statusLabel, statusTone } from "./sales.format";

export interface LeadsListProps {
  /** The loaded leads, newest first. */
  readonly leads: readonly LeadView[];
  readonly linkTo: (leadId: string) => PageLink;
  /** While picking leads for bulk assign: the picked ids, and a row's press picks or drops it. */
  readonly selection?: LeadSelection | undefined;
}

export interface LeadSelection {
  readonly selected: readonly string[];
  readonly onToggle: (leadId: string) => void;
}

/** The pick mark: a check when picked, a plus to pick; the label says which, not the icon alone. */
function PickMark({ picked }: { readonly picked: boolean }) {
  return (
    <Icon name={picked ? "check-circle" : "plus"} size="lg" tone={picked ? "primary" : "muted"} />
  );
}

/**
 * The leads as rows on one paper card, newest first: who, where and when, what is next, and the stage. A
 * row opens its lead or, while leads are being picked for bulk assign, picks it.
 *
 *   <LeadsList leads={page.items} linkTo={linkTo} />
 */
export function LeadsList({ leads, linkTo, selection }: LeadsListProps) {
  const now = Date.now();
  return (
    <Card tone="paper" padding="none" className="px-4.5 py-2 md:px-7" testID="leads-list">
      {leads.map((lead, index) => {
        const picked = selection?.selected.includes(lead.id) ?? false;
        const summary = leadCardLabel(lead, now);
        return (
          <ListItem
            key={lead.id}
            tone="plain"
            title={lead.name}
            subtitle={leadPlan(lead)}
            meta={leadSignals(lead, now)
              .map(({ text }) => text)
              .join(", ")}
            leading={
              selection ? (
                <PickMark picked={picked} />
              ) : (
                <Avatar name={lead.name} tone="highlight" />
              )
            }
            trailing={
              <StatusChip
                label={statusLabel(lead.status)}
                tone={statusTone(lead.status)}
                size="sm"
              />
            }
            {...(selection ? { onPress: () => selection.onToggle(lead.id) } : linkTo(lead.id))}
            accessibilityLabel={selection ? `${picked ? "Picked" : "Pick"}. ${summary}` : summary}
            className={index === 0 ? "border-t-0" : undefined}
            testID={`lead-row-${lead.id}`}
          />
        );
      })}
    </Card>
  );
}
