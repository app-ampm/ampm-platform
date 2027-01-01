import { clientAmount, type SubscriptionReportRow } from "@ampm/core";
import { MoneyText, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import { subscriptionStatusLabel, subscriptionStatusTone } from "../accounts/accounts.format";
import type { FinanceTab } from "./finance-tab";
import { financeDay, lastAttemptLabel } from "./finance.format";

type Column = DataTableColumn<SubscriptionReportRow>;

export interface FinanceColumnsAt {
  readonly now: Date;
  /** From 1024, where the columns have room to breathe. */
  readonly isDesktop: boolean;
}

const from = (isDesktop: boolean): Column => ({
  key: "account",
  header: "From",
  width: isDesktop ? 180 : 150,
  grow: true,
  render: (row) => (
    <Text weight="semibold" tone="primary" numberOfLines={2} className="text-md">
      {row.accountName}
    </Text>
  ),
});

const plan = (isDesktop: boolean): Column => ({
  key: "plan",
  header: "For",
  width: isDesktop ? 170 : 120,
  grow: isDesktop,
  render: (row) => (
    <Text numberOfLines={2} className="text-md">
      {row.planName}
    </Text>
  ),
});

/** A day column: the day, or a dash while the plan has none. */
function day(
  key: string,
  header: string,
  width: number,
  isoOf: (row: SubscriptionReportRow) => string | null,
  now: Date,
): Column {
  return {
    key,
    header,
    width,
    render: (row) => {
      const iso = isoOf(row);
      return <Text className="text-md tabular-nums">{iso ? financeDay(iso, now) : "—"}</Text>;
    },
  };
}

/** The plan's price: what a payment records, a client-facing amount. */
const AMOUNT: Column = {
  key: "amount",
  header: "Amount",
  width: 110,
  align: "end",
  render: (row) => (
    <MoneyText amount={clientAmount(row.amount.minor)} variant="body" className="text-md" />
  ),
};

const lastTry = (isDesktop: boolean): Column => ({
  key: "last-payment",
  header: "Last try",
  width: isDesktop ? 170 : 120,
  render: (row) => (
    <Text numberOfLines={3} className="text-md">
      {lastAttemptLabel(row)}
    </Text>
  ),
});

const STATUS: Column = {
  key: "status",
  header: "Now",
  width: 130,
  render: (row) => (
    <StatusMark
      label={subscriptionStatusLabel(row.status)}
      tone={subscriptionStatusTone(row.status)}
    />
  ),
};

/**
 * The table's columns for a view: what Finance needs to act on it. Each view's widths add up to at most
 * 600, inside the card at 768 beside the folded menu.
 *
 *   <DataTable columns={financeColumns("awaiting", { now: new Date(), isDesktop })} … />
 */
export function financeColumns(
  tab: FinanceTab,
  { now, isDesktop }: FinanceColumnsAt,
): readonly Column[] {
  const lead = [from(isDesktop), plan(isDesktop)];
  const width = isDesktop ? 120 : 100;
  const began = day("started", "Began", width, (row) => row.startsAt, now);
  const ends = day("ends", "Ends", width, (row) => row.endsAt, now);
  if (tab === "awaiting") {
    const since = day("waiting", "Since", width, (row) => row.createdAt, now);
    return [...lead, since, AMOUNT, lastTry(isDesktop)];
  }
  if (tab === "all") {
    return isDesktop ? [...lead, began, ends, AMOUNT, STATUS] : [...lead, AMOUNT, STATUS];
  }
  return [...lead, began, ends, AMOUNT];
}
