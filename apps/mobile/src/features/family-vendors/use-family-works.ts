import { useClientVendorPrices, useClientVendors } from "@ampm/api-client";

import { familyWorks, offersOf, type FamilyWork, type Offer } from "./family-works";

export interface FamilyWorks {
  /** Undefined until both the vendors and their prices are read. */
  readonly works: readonly FamilyWork[] | undefined;
  /** Each of them by itself, with those AMPM took back, which no work lists. */
  readonly offers: readonly Offer[] | undefined;
  readonly error: Error | null;
  readonly refetch: () => void;
}

/**
 * The vendors a family was sent with what each costs, by what they are for. A price that could not be read is an
 * error of the page: a vendor without it would read as one AMPM has no price for.
 *
 *   const { works, error, refetch } = useFamilyWorks(wedding.id);
 */
export function useFamilyWorks(projectId: string): FamilyWorks {
  const vendors = useClientVendors(projectId);
  const prices = useClientVendorPrices(projectId);
  const refetch = (): void => {
    for (const query of [vendors, prices]) if (query.isError) void query.refetch();
  };
  if (!vendors.data || !prices.data) {
    const error = (vendors.data ? null : vendors.error) ?? (prices.data ? null : prices.error);
    return { works: undefined, offers: undefined, error, refetch };
  }
  const offers = offersOf(vendors.data.items, prices.data.items);
  return { works: familyWorks(offers), offers, error: null, refetch };
}
