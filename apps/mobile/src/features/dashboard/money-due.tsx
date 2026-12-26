import { View } from "react-native";

import { capitalised, clientAmount, countWord, type PaymentsViews } from "@ampm/core";
import { InternalPanel, MoneyText, SectionError, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { costText } from "@/features/wedding-budget/budget.format";
import { owedSums } from "@/features/wedding-payments/owed.format";

import { PanelMore } from "@/components/panel-more";
import type { HomeMoney, HomePart } from "./use-team-home";

const paymentsOf = (count: number): string =>
  `${capitalised(countWord(count))} ${count === 1 ? "payment" : "payments"}`;

interface AmountProps {
  readonly label: string;
  readonly minor: number;
  readonly note: string;
  readonly isLate?: boolean | undefined;
}

/** One amount of what families owe, which they may read too. */
function Amount({ label, minor, note, isLate = false }: AmountProps) {
  return (
    <View className="min-w-32 flex-1 gap-0.5">
      <Text variant="label" tone="muted">
        {label}
      </Text>
      <MoneyText amount={clientAmount(minor)} variant="heading" />
      <Text tone={isLate ? "alert" : "muted"} className="text-md">
        {note}
      </Text>
    </View>
  );
}

/** What families owe: what is late and what comes in, whichever there is. */
function FamiliesOwe({ views: { late, soon } }: { readonly views: PaymentsViews }) {
  if (late.count + soon.count === 0) return null;
  return (
    <View className="flex-row flex-wrap gap-4">
      {late.count > 0 ? (
        <Amount label="Late" minor={late.owed.minor} note={paymentsOf(late.count)} isLate />
      ) : null}
      {soon.count > 0 ? (
        <Amount label="Coming in" minor={soon.owed.minor} note="In the next 30 days" />
      ) : null}
    </View>
  );
}

/** What AMPM has to pay, in the panel that says no client sees it. */
function ToPay({ views }: { readonly views: PaymentsViews }) {
  if (views.late.count + views.soon.count === 0) return null;
  const { both, late } = owedSums(views);
  return (
    <InternalPanel className="mt-1" testID="home-to-pay">
      <Text variant="label">To pay hotels and vendors, in the next 30 days</Text>
      <Text variant="heading" accessibilityRole="none">
        {costText(both)}
      </Text>
      {late.minor > 0 ? <Text tone="alert">{`${costText(late)} of it is late`}</Text> : null}
    </InternalPanel>
  );
}

/**
 * "Money due": what is late and what comes in within 30 days, of the weddings the person reads the payments of, and
 * what AMPM has to pay for those who may know.
 *
 *   <MoneyDue part={home.money} />
 */
export function MoneyDue({ part: { data, error, retry } }: { part: HomePart<HomeMoney> }) {
  if (error) return <SectionError title="Money due" error={error} onRetry={retry} />;
  const { families, suppliers } = data;
  return (
    <Panel
      title="Money due"
      trailing={<PanelMore label="Payments" href="/finance/weddings" testID="home-money-all" />}
      testID="home-money"
    >
      {families ? <FamiliesOwe views={families} /> : null}
      {suppliers ? <ToPay views={suppliers} /> : null}
    </Panel>
  );
}
