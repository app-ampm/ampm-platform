import { use, useState } from "react";

import { useDueMilestones, useDueMilestoneViews } from "@ampm/api-client";
import { clientAmount, formatShortDay, type DueMilestone, type PaymentsView } from "@ampm/core";
import { MoneyText, Stack, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { StatusMark } from "@/components/status-mark";
import { weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { TeamLookContext } from "@/navigation/team-look";
import { usePageLink } from "@/navigation/use-page-link";

import {
  dueMilestoneChip,
  dueMilestoneSummary,
  milestoneAmount,
  milestoneFor,
  NONE_OWED,
  openingView,
  owedDetail,
  phoneOpeningView,
} from "./owed.format";
import { OwedList } from "./owed-list";
import { OwedPart, type OwedRow } from "./owed-part";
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
    render: (milestone) => <StatusMark {...dueMilestoneChip(milestone, new Date())} />,
  },
];

/** A phone's row of one, in the team's new look. */
function rowOf(milestone: DueMilestone): OwedRow {
  const now = new Date();
  const { label, tone } = dueMilestoneChip(milestone, now);
  return {
    title: milestone.wedding.name,
    detail: owedDetail(milestoneFor(milestone), milestone.dueDate, now),
    standing: label,
    isAlert: tone === "danger",
    trailing: <AmountCell milestone={milestone} />,
  };
}

/**
 * What the families of every wedding owe AMPM (Admin-Payments, TW-82), each opening its milestone, where one is
 * reminded and money is written down.
 *
 *   <OwedClients />
 */
export function OwedClients() {
  const link = usePageLink();
  const isNewLook = use(TeamLookContext) !== null;
  const isPhone = !useLayoutAt("md");
  const views = useDueMilestoneViews().data;
  const [picked, setPicked] = useState<PaymentsView | null>(null);
  const opening = isNewLook && isPhone ? phoneOpeningView(views) : openingView(views);
  const view = picked ?? opening;
  const list = useDueMilestones(view, { keepPreviousData: true });
  const shared = {
    title: TITLE,
    view,
    onView: setPicked,
    views,
    list,
    columns: COLUMNS,
    linkTo: ({ id, wedding }: DueMilestone) => link(weddingMilestoneHref(wedding.id, id)),
    summaryOf: (milestone: DueMilestone) => dueMilestoneSummary(milestone, new Date()),
    none: NONE_OWED.clients[view],
    testID: "owed-milestones",
  };
  if (isNewLook) return <OwedPart {...shared} rowOf={rowOf} partID="owed-clients" />;
  return (
    <Panel title={TITLE} testID="owed-clients">
      <OwedList {...shared} />
    </Panel>
  );
}
