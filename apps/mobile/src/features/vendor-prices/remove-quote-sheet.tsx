import { useRemoveVendorQuote } from "@ampm/api-client";
import type { VendorQuote } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { quoteName } from "./vendor-prices.format";

export interface RemoveQuoteSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly quote: VendorQuote | null;
  readonly onClose: () => void;
}

/** Asks before a quote written down by mistake is taken off. */
export function RemoveQuoteSheet({ projectId, quote, onClose }: RemoveQuoteSheetProps) {
  const remove = useRemoveVendorQuote(projectId);
  const change = useSheetChange(onClose);
  const shown = useLast(quote);
  const submit = (): void => {
    if (!quote || remove.isPending) return;
    change(remove, quote.id, () => ({ title: "The quote is taken off", tone: "success" }));
  };
  return (
    <ConfirmSheet
      open={quote !== null}
      onClose={onClose}
      title="Take this quote off?"
      description={`${shown ? quoteName(shown) : "It"} was written down by mistake, and nobody works with it any more. A draft built on it keeps its own amounts.`}
      confirmLabel="Take it off"
      cancelLabel="Not now"
      destructive
      loading={remove.isPending}
      onConfirm={submit}
      testID="quote-remove"
    />
  );
}
