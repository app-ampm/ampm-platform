import { View } from "react-native";

import { useDueMilestones } from "@ampm/api-client";
import type { DueMilestone, PaymentsView } from "@ampm/core";
import { Section } from "@ampm/ui";

import { priceText } from "@/features/wedding-budget/budget.format";
import { weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { OwedRows, type OwedRow } from "./owed-rows";
import {
  dueMilestoneChip,
  dueMilestoneSummary,
  milestoneAmount,
  NONE_OWED,
  owedEnd,
  type OwedWhen,
} from "./owed.format";
import { THE_REST } from "./payments.format";

const TITLE: Readonly<Record<PaymentsView, string>> = {
  late: "Late",
  soon: "In the next 30 days",
  later: "Due later",
  paid: "What families have paid",
};
/** With nobody late, what is due next says so and needs no empty part over it. */
const NOBODY_LATE = "No family is late, and nothing is due in the next 30 days.";

interface PartProps {
  readonly view: PaymentsView;
  readonly none: string;
}

function Part({ view, none }: PartProps) {
  const link = usePageLink();
  const list = useDueMilestones(view);
  const rowOf = (milestone: DueMilestone): OwedRow => {
    const now = new Date();
    const { id, wedding, name, dueDate, invoiceNumber } = milestone;
    const amount = milestoneAmount(milestone);
    return {
      id,
      title: wedding.name,
      detail: `${name}, ${amount ? priceText(amount) : THE_REST.toLowerCase()}`,
      number: invoiceNumber ?? undefined,
      end: owedEnd(dueMilestoneChip(milestone, now), dueDate, now),
      link: link(weddingMilestoneHref(wedding.id, id)),
      spoken: dueMilestoneSummary(milestone, now),
    };
  };
  return (
    <Section title={TITLE[view]} testID={`owed-clients-${view}`}>
      <OwedRows list={list} rowOf={rowOf} none={none} testID={`owed-milestones-${view}`} />
    </Section>
  );
}

/** What is late, over what is due within 30 days. */
function DueNow({ isAnyLate }: { readonly isAnyLate: boolean }) {
  if (!isAnyLate) return <Part view="soon" none={NOBODY_LATE} />;
  return (
    <>
      <Part view="late" none={NONE_OWED.clients.late} />
      <Part view="soon" none={NONE_OWED.clients.soon} />
    </>
  );
}

export interface OwedClientsProps {
  readonly when: OwedWhen;
  readonly isAnyLate: boolean;
}

/**
 * What the families of every wedding owe AMPM (ADue, TW-82), what is late first, each opening its milestone, where a
 * family is reminded and money is written down.
 *
 *   <OwedClients when="due" isAnyLate />
 */
export function OwedClients({ when, isAnyLate }: OwedClientsProps) {
  return (
    <View className="gap-9 lg:gap-12" testID="owed-clients">
      {when === "due" ? (
        <DueNow isAnyLate={isAnyLate} />
      ) : (
        <Part key={when} view={when} none={NONE_OWED.clients[when]} />
      )}
    </View>
  );
}
