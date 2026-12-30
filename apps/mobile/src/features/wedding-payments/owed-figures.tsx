import { use } from "react";

import { useDueBillViews, useDueMilestoneViews } from "@ampm/api-client";
import type { PaymentsViews } from "@ampm/core";
import { InternalPanel, Row, Skeleton, Text } from "@ampm/ui";

import { AmountCard, FIGURE_CARD, FIGURE_SIZE } from "@/components/amount-card";
import { PageFigures, type PageFigure } from "@/components/page-figures";
import { costText, priceText } from "@/features/wedding-budget/budget.format";
import { TeamLookContext } from "@/navigation/team-look";

import { owedSums } from "./owed.format";

export interface OwedFiguresProps {
  readonly readsClients: boolean;
  readonly readsSuppliers: boolean;
}

/** What AMPM has to pay soon, in the panel that says no client sees it. */
function ToPay({ views }: { readonly views: PaymentsViews }) {
  const { both, late } = owedSums(views);
  return (
    <InternalPanel className={`${FIGURE_CARD} rounded-xl md:rounded-3xl`} testID="owed-to-pay">
      <Text variant="label">To pay hotels and vendors</Text>
      <Text variant="title" accessibilityRole="text" className={FIGURE_SIZE}>
        {costText(both)}
      </Text>
      <Text tone={late.minor > 0 ? "alert" : "muted"} className="text-md">
        {late.minor > 0 ? `${costText(late)} of it is late` : "In the next 30 days"}
      </Text>
    </InternalPanel>
  );
}

/** The same figures in one line on the page, in the team's new look: what is late is said under what it is part of. */
function pageFigures(
  clients: PaymentsViews | undefined,
  suppliers: PaymentsViews | undefined,
): readonly PageFigure[] {
  const figureOf = (views: PaymentsViews, textOf: typeof priceText) => {
    const { both, late } = owedSums(views);
    const isLate = late.minor > 0;
    const lateNote =
      late.minor === both.minor ? "All of it is late" : `${textOf(late)} of it is late`;
    const note = isLate ? lateNote : "In the next 30 days";
    return { value: textOf(both), note, isLate };
  };
  return [
    ...(clients ? [{ key: "in", label: "Coming in", ...figureOf(clients, priceText) }] : []),
    ...(suppliers
      ? [
          {
            key: "out",
            label: "Going out",
            ...figureOf(suppliers, costText),
            isInternal: true,
          },
        ]
      : []),
  ];
}

/**
 * What is coming in and what is to be paid over every wedding (Admin-Payments): each figure for those who read
 * the list under it. One that can't be read is left out, since its list says so.
 *
 *   <OwedFigures readsClients readsSuppliers={false} />
 */
export function OwedFigures({ readsClients, readsSuppliers }: OwedFiguresProps) {
  const clients = useDueMilestoneViews({ enabled: readsClients });
  const suppliers = useDueBillViews({ enabled: readsSuppliers });
  const isNewLook = use(TeamLookContext) !== null;
  if (clients.isLoading || suppliers.isLoading) {
    return <Skeleton className="h-28 w-full rounded-3xl" testID="owed-figures-loading" />;
  }
  if (isNewLook) {
    return (
      <PageFigures figures={pageFigures(clients.data, suppliers.data)} testID="owed-figures" />
    );
  }
  const { data } = clients;
  return (
    <Row gap={3.5} align="stretch" wrap testID="owed-figures">
      {data ? (
        <>
          <AmountCard
            label="Late"
            amount={data.late.owed}
            note={data.late.count > 0 ? "From families whose day has passed" : "No family is late"}
            isLate={data.late.count > 0}
            testID="owed-late"
          />
          <AmountCard
            label="Coming in"
            amount={data.soon.owed}
            note="In the next 30 days"
            testID="owed-soon"
          />
        </>
      ) : null}
      {suppliers.data ? <ToPay views={suppliers.data} /> : null}
    </Row>
  );
}
