import { useSupplierContracts, useWeddingBills } from "@ampm/api-client";
import {
  canVendorInvoice,
  isVendorGoingAhead,
  type SupplierContract,
  type VendorOptionItem,
  type WeddingBill,
  type WeddingProjectStaffView,
} from "@ampm/core";

import { useContractPermissions } from "@/features/wedding-contracts/use-contract-permissions";
import { usePaymentPermissions } from "@/features/wedding-payments/use-payment-permissions";

/** One kind of paper, as its part of the panel shows it. */
export interface PapersOf<Paper> {
  readonly items: readonly Paper[];
  readonly isPending: boolean;
  readonly error: unknown;
  readonly refetch: () => unknown;
  /** Write one down now: the family chose the vendor, and the person keeps this kind. */
  readonly canAdd: boolean;
}

export interface VendorPapers {
  /** Null for who doesn't read them. */
  readonly contracts: PapersOf<SupplierContract> | null;
  readonly bills: PapersOf<WeddingBill> | null;
}

/**
 * The contracts AMPM has with one vendor of a wedding and what it asked to be paid, each only for who may read it: the
 * wedding's own lists, with everybody else's left out.
 *
 *   const { contracts, bills } = useVendorPapers(wedding, option);
 */
export function useVendorPapers(
  wedding: WeddingProjectStaffView,
  { id, status }: Pick<VendorOptionItem, "id" | "status">,
): VendorPapers {
  const contracts = useContractPermissions(wedding);
  const payments = usePaymentPermissions(wedding).bills;
  // Nothing is on paper with a vendor before the family chose it.
  const mayHavePapers = canVendorInvoice(status);
  const readsContracts = mayHavePapers && contracts.reads.includes("vendor");
  const readsBills = mayHavePapers && payments.reads.includes("vendor");
  const written = useSupplierContracts(wedding.id, { enabled: readsContracts });
  const asked = useWeddingBills(wedding.id, { enabled: readsBills });
  return {
    contracts: readsContracts
      ? {
          items: (written.data?.items ?? []).filter(({ supplier }) => supplier.optionId === id),
          isPending: written.isPending,
          error: written.data ? null : written.error,
          refetch: written.refetch,
          canAdd: contracts.writes.includes("vendor") && isVendorGoingAhead(status),
        }
      : null,
    bills: readsBills
      ? {
          items: (asked.data?.items ?? []).filter(({ supplier }) => supplier.optionId === id),
          isPending: asked.isPending,
          error: asked.data ? null : asked.error,
          refetch: asked.refetch,
          canAdd: payments.writes.includes("vendor"),
        }
      : null,
  };
}
