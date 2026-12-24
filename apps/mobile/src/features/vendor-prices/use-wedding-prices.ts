import { useVendorProposals, useVendorQuotes } from "@ampm/api-client";
import type { VendorProposalItem, VendorQuote, WeddingProjectStaffView } from "@ampm/core";

import { useVendorPricePermissions } from "./use-vendor-price-permissions";
import { versionThatCounts, type PriceFigures } from "./vendor-prices.format";

const NO_VERSIONS: readonly VendorProposalItem[] = [];
const NO_QUOTES: readonly VendorQuote[] = [];

/**
 * What every vendor of a wedding asks and what the family is offered for each, of what the reader may have: what they
 * may not read is not asked for.
 *
 *   const { figuresOf } = useWeddingPrices(wedding);
 *   figuresOf(option.id).version?.amount;
 */
export function useWeddingPrices(wedding: WeddingProjectStaffView) {
  const { readsPrices, readsCost, readsQuotes } = useVendorPricePermissions(wedding);
  const proposals = useVendorProposals(wedding.id, { enabled: readsPrices });
  const quotes = useVendorQuotes(wedding.id, { enabled: readsQuotes });
  const versions = proposals.data?.items ?? NO_VERSIONS;
  const asked = quotes.data?.items ?? NO_QUOTES;
  const versionsOf = (optionId: string): readonly VendorProposalItem[] =>
    versions.filter((version) => version.optionId === optionId);
  const quotesOf = (optionId: string): readonly VendorQuote[] =>
    asked.filter((quote) => quote.optionId === optionId);
  const figuresOf = (optionId: string): PriceFigures => ({
    version: versionThatCounts(versionsOf(optionId)),
    quote: quotesOf(optionId)[0],
  });
  return {
    readsPrices,
    readsCost,
    readsQuotes,
    proposals,
    quotes,
    versions,
    versionsOf,
    quotesOf,
    figuresOf,
  };
}
