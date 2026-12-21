import { formatAmount, internalAmount, rupeesToMinor } from "@ampm/core";

/*
 * What a proposal leaves AMPM, worked out from its two totals so the team sees it as they type. The API
 * derives and keeps its own. Staff only: every figure here is drawn inside an InternalPanel.
 */

export interface Margin {
  /** "₹3,30,000". */
  readonly amount: string;
  /** Of what the client pays: "18.3%". */
  readonly percent: string;
}

const ONE_DECIMAL = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

/**
 * The margin of two totals in paise; null while there is no client total to take it from.
 *
 *   marginOf(1_800_000_00, 1_470_000_00) // { amount: "₹3,30,000", percent: "18.3%" }
 */
export function marginOf(clientMinor: number, internalMinor: number): Margin | null {
  if (clientMinor <= 0) return null;
  const minor = clientMinor - internalMinor;
  return {
    amount: formatAmount(internalAmount(minor)),
    percent: `${ONE_DECIMAL.format((minor / clientMinor) * 100)}%`,
  };
}

/** The same from two totals as typed; null until both are amounts. */
export function marginOfTyped(clientTotal: string, internalTotal: string): Margin | null {
  const client = rupeesToMinor(clientTotal.trim());
  const internal = rupeesToMinor(internalTotal.trim());
  return client === null || internal === null ? null : marginOf(client, internal);
}
