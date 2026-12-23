import { useRouter, type Href } from "expo-router";

import type { WeddingProjectStaffView } from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";

import { useApprovalPermissions } from "@/features/wedding-approvals/use-approval-permissions";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { useFunctionPermissions } from "@/features/wedding-functions/use-function-permissions";
import { useWeddingRequestPermissions } from "@/features/wedding-requests/use-team-request-permissions";

import { useWeddingPeoplePermissions } from "./use-wedding-people-permissions";
import { useWeddingPlacesPermissions } from "./use-wedding-places-permissions";
import {
  weddingApprovalsHref,
  weddingBudgetHref,
  weddingFunctionsHref,
  weddingHotelsHref,
  weddingHref,
  weddingPeopleHref,
  weddingRequestsHref,
} from "./weddings.format";

/** The parts of a wedding, each a page of its own. */
export type WeddingSection =
  "overview" | "functions" | "budget" | "requests" | "approvals" | "people" | "hotels";

interface Tab {
  readonly value: WeddingSection;
  readonly label: string;
  readonly href: Href;
}

export interface WeddingTabsProps {
  readonly wedding: WeddingProjectStaffView;
  /** The part this page shows; its tab is the selected one. */
  readonly section: WeddingSection;
}

/** The parts of the wedding this person may open, in the order of their tabs. */
function useOpenTabs(wedding: WeddingProjectStaffView): readonly Tab[] {
  const { id } = wedding;
  const functions = useFunctionPermissions(wedding);
  const budget = useBudgetPermissions(wedding);
  const requests = useWeddingRequestPermissions(wedding);
  const approvals = useApprovalPermissions(wedding);
  const people = useWeddingPeoplePermissions(wedding);
  const places = useWeddingPlacesPermissions(wedding);
  const all: readonly (Tab & { readonly canOpen: boolean })[] = [
    { value: "overview", label: "Overview", href: weddingHref(id), canOpen: true },
    {
      value: "functions",
      label: "Functions",
      href: weddingFunctionsHref(id),
      canOpen: functions.canOpen,
    },
    { value: "budget", label: "Budget", href: weddingBudgetHref(id), canOpen: budget.canOpen },
    {
      value: "requests",
      label: "Requests",
      href: weddingRequestsHref(id),
      canOpen: requests.canOpen,
    },
    {
      value: "approvals",
      label: "Approvals",
      href: weddingApprovalsHref(id),
      canOpen: approvals.canOpen,
    },
    { value: "people", label: "People", href: weddingPeopleHref(id), canOpen: people.canOpen },
    { value: "hotels", label: "Hotels", href: weddingHotelsHref(id), canOpen: places.canOpen },
  ];
  return all.filter(({ canOpen }) => canOpen);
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
    if (tab && tab.value !== section) router.replace(tab.href);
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
