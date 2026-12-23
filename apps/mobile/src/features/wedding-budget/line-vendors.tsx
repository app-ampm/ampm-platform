import type { BudgetLineInternalView, WeddingProjectStaffView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { useMayOnWedding } from "@/features/weddings/use-wedding-permissions";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

const OPTIONS_READ = "vendors.vendor_assignments_client_decisions.read";

export interface LineVendorsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly line: BudgetLineInternalView;
}

/** The vendors whose price the line is about, those the family is choosing between first, each at its price (D-332). */
function vendorsOf({ vendorProposal, vendorsAsked }: BudgetLineInternalView) {
  const isAsked = vendorsAsked.some(({ optionId }) => optionId === vendorProposal?.optionId);
  return [...vendorsAsked, ...(vendorProposal?.isStanding && !isAsked ? [vendorProposal] : [])];
}

/** The way to each of them, where the price is written and changed; for someone who reads the wedding's vendors. */
export function LineVendors({ wedding, line }: LineVendorsProps) {
  const link = usePageLink();
  const mayRead = useMayOnWedding()(OPTIONS_READ)(wedding);
  if (!mayRead) return null;
  return vendorsOf(line).map(({ optionId, vendorName }) => (
    <Button
      key={optionId}
      variant="secondary"
      size="sm"
      iconEnd="arrow-right"
      {...link(weddingVendorHref(wedding.id, optionId))}
      testID={`budget-line-vendor-${optionId}`}
    >
      {`Open ${vendorName}`}
    </Button>
  ));
}
