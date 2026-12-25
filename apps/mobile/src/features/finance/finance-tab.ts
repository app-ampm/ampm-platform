/**
 * The report's views: what nobody has paid for yet first, then what is open, what ends soon (the home
 * page's card opens it, D-233), then everything.
 */
export type FinanceTab = "awaiting" | "active" | "expiring" | "all";

export const FINANCE_TABS: readonly { readonly value: FinanceTab; readonly label: string }[] = [
  { value: "awaiting", label: "Not paid yet" },
  { value: "active", label: "Open" },
  { value: "expiring", label: "Ends soon" },
  { value: "all", label: "All plans" },
];

export function isFinanceTab(value: string): value is FinanceTab {
  return FINANCE_TABS.some((tab) => tab.value === value);
}

/** The view an address names (`/finance?tab=expiring`), or Not paid yet for none or an unknown one. */
export function parseFinanceTab(value: string | string[] | undefined): FinanceTab {
  const first = Array.isArray(value) ? value[0] : value;
  return first !== undefined && isFinanceTab(first) ? first : "awaiting";
}
