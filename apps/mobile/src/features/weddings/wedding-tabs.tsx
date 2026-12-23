import { useRouter, type Href } from "expo-router";

import type { WeddingProjectStaffView } from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";

import { useApprovalPermissions } from "@/features/wedding-approvals/use-approval-permissions";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { useContractPermissions } from "@/features/wedding-contracts/use-contract-permissions";
import { useDesignPermissions } from "@/features/wedding-designs/use-design-permissions";
import { useFilePermissions } from "@/features/wedding-files/use-file-permissions";
import { useFunctionPermissions } from "@/features/wedding-functions/use-function-permissions";
import { useInvitationPermissions } from "@/features/wedding-invitations/use-invitation-permissions";
import { usePaymentPermissions } from "@/features/wedding-payments/use-payment-permissions";
import { useWeddingRequestPermissions } from "@/features/wedding-requests/use-team-request-permissions";
import { useVendorOptionPermissions } from "@/features/wedding-vendors/use-vendor-option-permissions";

import { useWeddingPeoplePermissions } from "./use-wedding-people-permissions";
import { useWeddingPlacesPermissions } from "./use-wedding-places-permissions";
import {
  weddingApprovalsHref,
  weddingBudgetHref,
  weddingContractsHref,
  weddingDesignsHref,
  weddingFilesHref,
  weddingFunctionsHref,
  weddingHotelsHref,
  weddingHref,
  weddingInvitationsHref,
  weddingPaymentsHref,
  weddingPeopleHref,
  weddingRequestsHref,
  weddingVendorsHref,
} from "./weddings.format";

/** The parts of a wedding, each a page of its own. */
export type WeddingSection =
  | "overview"
  | "functions"
  | "designs"
  | "vendors"
  | "budget"
  | "invitations"
  | "contracts"
  | "payments"
  | "requests"
  | "approvals"
  | "files"
  | "people"
  | "hotels";

interface Tab {
  readonly value: WeddingSection;
  readonly label: string;
  readonly hrefOf: (projectId: string) => Href;
}

/** Every part, in the order of their tabs. */
const TABS: readonly Tab[] = [
  { value: "overview", label: "Overview", hrefOf: weddingHref },
  { value: "functions", label: "Functions", hrefOf: weddingFunctionsHref },
  { value: "designs", label: "Designs", hrefOf: weddingDesignsHref },
  { value: "vendors", label: "Vendors", hrefOf: weddingVendorsHref },
  { value: "budget", label: "Budget", hrefOf: weddingBudgetHref },
  { value: "invitations", label: "Invitations", hrefOf: weddingInvitationsHref },
  { value: "contracts", label: "Contracts", hrefOf: weddingContractsHref },
  { value: "payments", label: "Payments", hrefOf: weddingPaymentsHref },
  { value: "requests", label: "Requests", hrefOf: weddingRequestsHref },
  { value: "approvals", label: "Approvals", hrefOf: weddingApprovalsHref },
  { value: "files", label: "Files", hrefOf: weddingFilesHref },
  { value: "people", label: "People", hrefOf: weddingPeopleHref },
  { value: "hotels", label: "Hotels", hrefOf: weddingHotelsHref },
];

export interface WeddingTabsProps {
  readonly wedding: WeddingProjectStaffView;
  /** The part this page shows; its tab is the selected one. */
  readonly section: WeddingSection;
}

/** The parts of the wedding this person may open. */
function useOpenTabs(wedding: WeddingProjectStaffView): readonly Tab[] {
  const canOpen: Readonly<Record<WeddingSection, boolean>> = {
    overview: true,
    functions: useFunctionPermissions(wedding).canOpen,
    designs: useDesignPermissions(wedding).canOpen,
    vendors: useVendorOptionPermissions(wedding).canOpen,
    budget: useBudgetPermissions(wedding).canOpen,
    invitations: useInvitationPermissions(wedding).canOpen,
    contracts: useContractPermissions(wedding).canOpen,
    payments: usePaymentPermissions(wedding).canOpen,
    requests: useWeddingRequestPermissions(wedding).canOpen,
    approvals: useApprovalPermissions(wedding).canOpen,
    files: useFilePermissions(wedding).canOpen,
    people: useWeddingPeoplePermissions(wedding).canOpen,
    hotels: useWeddingPlacesPermissions(wedding).canOpen,
  };
  return TABS.filter(({ value }) => canOpen[value]);
}

/**
 * The parts of a wedding the person may open (Admin-Members); nothing for someone with only the first. A
 * tab replaces the page rather than stacking it, so back always returns to the weddings.
 *
 *   <WeddingTabs wedding={wedding} section="people" />
 */
export function WeddingTabs({ wedding, section }: WeddingTabsProps) {
  const router = useRouter();
  const tabs = useOpenTabs(wedding);
  if (tabs.length === 1) return null;
  const open = (value: string): void => {
    const tab = tabs.find((each) => each.value === value);
    if (tab && tab.value !== section) router.replace(tab.hrefOf(wedding.id));
  };
  return (
    <SegmentedControl
      variant="tabs"
      scrollable
      accessibilityLabel="Parts of the wedding"
      options={tabs}
      value={section}
      onChange={open}
      testID="wedding-tabs"
    />
  );
}
