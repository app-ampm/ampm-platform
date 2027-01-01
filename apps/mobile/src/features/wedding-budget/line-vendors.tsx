import type { BudgetLineInternalView, WeddingProjectStaffView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { useMayOnWedding } from "@/features/weddings/use-wedding-permissions";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

const OPTIONS_READ = "vendors.vendor_assignments_client_decisions.read";

export interface LineVendorsOf {
  readonly wedding: WeddingProjectStaffView;
  readonly line: BudgetLineInternalView;
}

/** The vendors whose price the line is about, those the family is choosing between first, each at its price (D-332). */
function vendorsOf({ vendorProposal, vendorsAsked }: BudgetLineInternalView) {
  const isAsked = vendorsAsked.some(({ optionId }) => optionId === vendorProposal?.optionId);
  return [...vendorsAsked, ...(vendorProposal?.isStanding && !isAsked ? [vendorProposal] : [])];
}

/** Those vendors, and whether this person reads the wedding's vendors and so opens them. */
export function useLineVendors({ wedding, line }: LineVendorsOf) {
  return { vendors: vendorsOf(line), mayOpen: useMayOnWedding()(OPTIONS_READ)(wedding) };
}

export interface VendorLinkProps {
  readonly wedding: WeddingProjectStaffView;
  readonly vendor: { readonly optionId: string; readonly vendorName: string };
}

/** The way to one of them, where its price is written and changed. */
export function VendorLink({ wedding, vendor: { optionId, vendorName } }: VendorLinkProps) {
  const link = usePageLink();
  return (
    <Button
      variant="link"
      size="sm"
      {...link(weddingVendorHref(wedding.id, optionId))}
      accessibilityLabel={`Open ${vendorName}`}
      testID={`budget-line-vendor-${optionId}`}
    >
      Open
    </Button>
  );
}
