import { View } from "react-native";

import type { LeadView } from "@ampm/core";
import { Avatar, ListItem, Text, type PageLink } from "@ampm/ui";

import { PickMark } from "@/components/pick-mark";
import { LongRowList } from "@/components/row-list";

import { leadCardLabel, leadSignals } from "./lead-signals";
import { leadPlan, statusLabel } from "./sales.format";

export interface LeadsListProps {
  /** The loaded leads, in the order to show them. */
  readonly leads: readonly LeadView[];
  readonly linkTo: (leadId: string) => PageLink;
  /** While picking leads for bulk assign: the picked ids, and a row's press picks or drops it. */
  readonly selection?: LeadSelection | undefined;
}

export interface LeadSelection {
  readonly selected: readonly string[];
  readonly onToggle: (leadId: string) => void;
}

/**
 * The leads as ruled rows on the page: who, where and when, what is next, and the stage. A row opens its lead or, while
 * leads are being picked for bulk assign, picks it.
 *
 *   <LeadsList leads={page.items} linkTo={linkTo} />
 */
export function LeadsList({ leads, linkTo, selection }: LeadsListProps) {
  const now = Date.now();
  return (
    <View testID="leads-list">
      <LongRowList
        rows={leads}
        keyExtractor={({ id }) => id}
        renderRow={(lead) => {
          const picked = selection?.selected.includes(lead.id) ?? false;
          const summary = leadCardLabel(lead, now);
          return (
            <ListItem
              tone="plain"
              title={lead.name}
              subtitle={leadPlan(lead)}
              meta={leadSignals(lead, now)
                .map(({ text }) => text)
                .join(". ")}
              leading={
                selection ? <PickMark isPicked={picked} /> : <Avatar name={lead.name} tone="line" />
              }
              trailing={
                <Text tone="muted" className="text-sm">
                  {statusLabel(lead.status)}
                </Text>
              }
              {...(selection ? { onPress: () => selection.onToggle(lead.id) } : linkTo(lead.id))}
              accessibilityLabel={selection ? `${picked ? "Picked" : "Pick"}. ${summary}` : summary}
              testID={`lead-row-${lead.id}`}
            />
          );
        }}
      />
    </View>
  );
}
