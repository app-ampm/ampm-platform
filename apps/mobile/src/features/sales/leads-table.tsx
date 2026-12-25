import type { LeadView } from "@ampm/core";
import { Avatar, cn, DataTable, Row, Text, type DataTableColumn, type PageLink } from "@ampm/ui";
import { View } from "react-native";

import { PickMark } from "@/components/pick-mark";
import { TablePanel } from "@/components/table-panel";

import { leadPlace } from "./lead-order";
import { leadCardLabel, leadSignals } from "./lead-signals";
import type { LeadSelection } from "./leads-list";
import { isOpenLead, statusLabel } from "./sales.format";

/** Who it is and where, with their initials, or the mark of a lead that is being picked. */
function LeadCell({
  lead,
  isPicked,
}: {
  readonly lead: LeadView;
  readonly isPicked?: boolean | undefined;
}) {
  return (
    <Row gap={3}>
      {isPicked === undefined ? (
        <Avatar name={lead.name} tone="highlight" />
      ) : (
        <PickMark isPicked={isPicked} />
      )}
      <View className="min-w-0 flex-1">
        <Text weight="extrabold">{lead.name}</Text>
        <Text tone="muted" className="text-md">
          {leadPlace(lead)}
        </Text>
      </View>
    </Row>
  );
}

/** What is next, or late; under it what else Sales should know. */
function NextStepCell({ lead, now }: { readonly lead: LeadView; readonly now: number }) {
  const [next, ...others] = leadSignals(lead, now);
  return (
    <View>
      {next ? (
        <Text
          weight={next.isAlert ? "bold" : "medium"}
          className={cn(next.isAlert && "text-alert")}
        >
          {next.text}
        </Text>
      ) : null}
      {others.map(({ key, text, isAlert }) => (
        <Text key={key} tone="muted" className={cn("text-md", isAlert && "text-alert")}>
          {text}
        </Text>
      ))}
    </View>
  );
}

function OwnerCell({ lead }: { readonly lead: LeadView }) {
  if (lead.ownerName) return <Text>{lead.ownerName}</Text>;
  const isMissed = isOpenLead(lead.status);
  return (
    <Text weight={isMissed ? "bold" : "medium"} className={cn(isMissed && "text-alert")}>
      {isMissed ? "No one yet" : "No one"}
    </Text>
  );
}

// 640 in all, the page's width at 768 beside the narrow menu, so a tablet scrolls nothing sideways.
function columnsOf(
  now: number,
  selected: readonly string[] | undefined,
): DataTableColumn<LeadView>[] {
  return [
    {
      key: "lead",
      header: "Lead",
      width: 186,
      grow: true,
      render: (lead) => <LeadCell lead={lead} isPicked={selected?.includes(lead.id)} />,
    },
    {
      key: "guests",
      header: "Guests",
      width: 78,
      render: (lead) => <Text className="tabular-nums">{lead.guestEstimate ?? "Not said"}</Text>,
    },
    {
      key: "stage",
      header: "Stage",
      width: 136,
      render: (lead) => <Text>{statusLabel(lead.status)}</Text>,
    },
    {
      key: "with",
      header: "With",
      width: 110,
      grow: true,
      render: (lead) => <OwnerCell lead={lead} />,
    },
    {
      key: "next",
      header: "Next step",
      width: 130,
      grow: true,
      render: (lead) => <NextStepCell lead={lead} now={now} />,
    },
  ];
}

export interface LeadsTableProps {
  /** The loaded leads, in the order to look at them. */
  readonly leads: readonly LeadView[];
  readonly now: number;
  readonly linkTo: (leadId: string) => PageLink;
  /** While picking leads for bulk assign: the picked ids, and a row's press picks or drops it. */
  readonly selection?: LeadSelection | undefined;
}

/**
 * The leads as a table at a desk, in the team's new look: who and where, how many guests, how far they are, who looks
 * after them and what is next, in red where something is missing or late. A row opens its lead, or picks it.
 *
 *   <LeadsTable leads={inOrderOfNeed(page.items, now)} now={now} linkTo={linkTo} />
 */
export function LeadsTable({ leads, now, linkTo, selection }: LeadsTableProps) {
  const label = (lead: LeadView): string => {
    const summary = leadCardLabel(lead, now);
    if (!selection) return summary;
    return `${selection.selected.includes(lead.id) ? "Picked" : "Pick"}. ${summary}`;
  };
  return (
    <TablePanel testID="leads-table">
      <DataTable
        columns={columnsOf(now, selection?.selected)}
        rows={leads}
        keyExtractor={(lead) => lead.id}
        rowLink={(lead) =>
          selection ? { onPress: () => selection.onToggle(lead.id) } : linkTo(lead.id)
        }
        rowAccessibilityLabel={label}
      />
    </TablePanel>
  );
}
