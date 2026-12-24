import { useState } from "react";

import { useDueMilestones, useDueMilestoneViews } from "@ampm/api-client";
import { clientAmount, formatShortDay, type DueMilestone, type PaymentsView } from "@ampm/core";
import { MoneyText, Stack, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import {
  dueMilestoneChip,
  dueMilestoneSummary,
  milestoneAmount,
  milestoneFor,
  NONE_OWED,
  openingView,
} from "./owed.format";
import { OwedList } from "./owed-list";
import { THE_REST } from "./payments.format";

const TITLE = "From clients";

function AmountCell({ milestone }: { readonly milestone: DueMilestone }) {
  const amount = milestoneAmount(milestone);
  if (!amount) return <Text weight="extrabold">{THE_REST}</Text>;
  return <MoneyText amount={clientAmount(amount.minor)} weight="extrabold" />;
}

const COLUMNS: readonly DataTableColumn<DueMilestone>[] = [
  {
    key: "from",
    header: "From",
    width: 200,
    grow: true,
    render: (milestone) => (
      <Stack>
        <Text weight="bold" numberOfLines={2}>
          {milestone.wedding.name}
        </Text>
        <Text tone="muted" className="text-md" numberOfLines={2}>
          {milestoneFor(milestone)}
        </Text>
      </Stack>
    ),
  },
  {
    key: "due",
    header: "Due",
    width: 90,
    render: ({ dueDate }) => (
      <Text className="tabular-nums">
        {dueDate ? formatShortDay(dueDate, new Date()) : "No day yet"}
      </Text>
    ),
  },
  {
    key: "amount",
    header: "Amount",
    width: 120,
    render: (milestone) => <AmountCell milestone={milestone} />,
  },
  {
    key: "status",
    header: "Now",
    width: 170,
    render: (milestone) => <StatusChip {...dueMilestoneChip(milestone, new Date())} size="sm" />,
  },
];

/**
 * What the families of every wedding owe AMPM (Admin-Payments, TW-82), each opening its milestone, where one is
 * reminded and money is written down.
 *
 *   <OwedClients />
 */
export function OwedClients() {
  const link = usePageLink();
  const views = useDueMilestoneViews().data;
  const [picked, setPicked] = useState<PaymentsView | null>(null);
  const view = picked ?? openingView(views);
  const list = useDueMilestones(view, { keepPreviousData: true });
  return (
    <Panel title={TITLE} testID="owed-clients">
      <OwedList
        title={TITLE}
        view={view}
        onView={setPicked}
        views={views}
        list={list}
        columns={COLUMNS}
        linkTo={({ id, wedding }) => link(weddingMilestoneHref(wedding.id, id))}
        summaryOf={(milestone) => dueMilestoneSummary(milestone, new Date())}
        none={NONE_OWED.clients[view]}
        testID="owed-milestones"
      />
    </Panel>
  );
}
