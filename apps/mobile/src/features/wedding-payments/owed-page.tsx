import { useState } from "react";

import { useDueBillViews, useDueMilestoneViews } from "@ampm/api-client";
import { FilterChip, Skeleton, Stack, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { PageColumns } from "@/components/page-columns";

import { LatePaymentCard } from "./late-payment-card";
import { OwedClients } from "./owed-clients";
import { OwedFigures } from "./owed-figures";
import { OwedSuppliers } from "./owed-suppliers";
import { countOf, openingWhen, OWED_WHEN, type OwedWhen } from "./owed.format";

/** The board's columns, 1.3 to 1. */
const RATIO = 1.3;

interface ShowProps {
  readonly when: OwedWhen;
  readonly onWhen: (when: OwedWhen) => void;
  /** The counts of the lists the reader reads. */
  readonly lists: Parameters<typeof countOf>[0];
}

/** What both lists show, with how many each holds. */
function ShowChips({ when, onWhen, lists }: ShowProps) {
  const isWide = useLayoutAt("md");
  return (
    <ListTools isRolling={!isWide} testID="owed-show">
      {OWED_WHEN.map(({ value, label }) => (
        <FilterChip
          key={value}
          label={label}
          count={countOf(lists, value)}
          selected={value === when}
          onPress={() => onWhen(value)}
          testID={`owed-show-${value}`}
        />
      ))}
    </ListTools>
  );
}

export interface OwedPageProps {
  readonly readsClients: boolean;
  readonly readsSuppliers: boolean;
}

/**
 * What families owe at the left and, for those who may know, what AMPM owes at the right (ADue), with the family that
 * is late the longest on the ivory card. One row of chips says when: due now, later, or paid.
 *
 *   <OwedPage readsClients readsSuppliers={false} />
 */
export function OwedPage({ readsClients, readsSuppliers }: OwedPageProps) {
  const clients = useDueMilestoneViews({ enabled: readsClients });
  const suppliers = useDueBillViews({ enabled: readsSuppliers });
  const [picked, setPicked] = useState<OwedWhen | null>(null);
  if (clients.isLoading || suppliers.isLoading) {
    return <Skeleton className="h-72 w-full rounded-md" testID="owed-figures-loading" />;
  }
  const lists = [clients.data, suppliers.data];
  const when = picked ?? openingWhen(lists);
  // Counts that can't be read say nothing: the list is asked for, and says itself what is wrong.
  const isAnyLate = clients.data?.late.count !== 0;
  const showsLatest = readsClients && when === "due" && clients.data !== undefined && isAnyLate;
  const weOwe = readsSuppliers ? <OwedSuppliers when={when} isSide={readsClients} /> : null;
  const side = (
    <>
      {weOwe}
      {showsLatest ? <LatePaymentCard /> : null}
    </>
  );
  return (
    <Stack gap={8}>
      <OwedFigures clients={clients.data} suppliers={suppliers.data} />
      <ShowChips when={when} onWhen={setPicked} lists={lists} />
      {readsClients ? (
        <PageColumns
          look="close"
          ratio={RATIO}
          main={<OwedClients when={when} isAnyLate={isAnyLate} />}
          side={weOwe || showsLatest ? side : null}
        />
      ) : (
        weOwe
      )}
    </Stack>
  );
}
