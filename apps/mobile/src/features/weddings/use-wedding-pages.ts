import type { WeddingProjectStaffView } from "@ampm/core";

import { useCheckInPermissions } from "@/features/check-ins/use-check-in-permissions";
import { useClosingPermissions } from "@/features/closing/use-closing-permissions";
import { useIncidentPermissions } from "@/features/incidents/use-incident-permissions";
import { useLostPropertyPermissions } from "@/features/lost-property/use-lost-property-permissions";
import { useRosterPermissions } from "@/features/roster/use-roster-permissions";
import { useRunOfShowPermissions } from "@/features/run-of-show/use-run-of-show-permissions";
import { useApprovalPermissions } from "@/features/wedding-approvals/use-approval-permissions";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { useContractPermissions } from "@/features/wedding-contracts/use-contract-permissions";
import { useDesignPermissions } from "@/features/wedding-designs/use-design-permissions";
import { useFilePermissions } from "@/features/wedding-files/use-file-permissions";
import { useFunctionPermissions } from "@/features/wedding-functions/use-function-permissions";
import { useInvitationPermissions } from "@/features/wedding-invitations/use-invitation-permissions";
import { useMenuPermissions } from "@/features/wedding-menus/use-menu-permissions";
import { usePaymentPermissions } from "@/features/wedding-payments/use-payment-permissions";
import { useProductionPermissions } from "@/features/wedding-production/use-production-permissions";
import { useReadinessPermissions } from "@/features/wedding-readiness/use-readiness-permissions";
import { useWeddingRequestPermissions } from "@/features/wedding-requests/use-team-request-permissions";
import { useRoomPermissions } from "@/features/wedding-rooms/use-room-permissions";
import { useVendorOptionPermissions } from "@/features/wedding-vendors/use-vendor-option-permissions";

import { useWeddingPeoplePermissions } from "./use-wedding-people-permissions";
import { useWeddingPlacesPermissions } from "./use-wedding-places-permissions";
import type { WeddingSection } from "./wedding-here";
import { WEDDING_PAGES, type WeddingPage } from "./wedding-pages";

/**
 * The pages of a wedding this person may open, in the menu's order (Admin-Members). However they are drawn, a list,
 * chips, tiles or tabs, they are these.
 *
 *   useWeddingPages(wedding).map(({ label }) => label); // ["Overview", "Functions", "People", …]
 */
export function useWeddingPages(wedding: WeddingProjectStaffView): readonly WeddingPage[] {
  const runOfShow = useRunOfShowPermissions(wedding);
  const canOpen: Readonly<Record<WeddingSection, boolean>> = {
    overview: true,
    functions: useFunctionPermissions(wedding).canOpen,
    designs: useDesignPermissions(wedding).canOpen,
    vendors: useVendorOptionPermissions(wedding).canOpen,
    budget: useBudgetPermissions(wedding).canOpen,
    invitations: useInvitationPermissions(wedding).canOpen,
    menus: useMenuPermissions(wedding).canOpen,
    contracts: useContractPermissions(wedding).canOpen,
    payments: usePaymentPermissions(wedding).canOpen,
    requests: useWeddingRequestPermissions(wedding).canOpen,
    approvals: useApprovalPermissions(wedding).canOpen,
    files: useFilePermissions(wedding).canOpen,
    people: useWeddingPeoplePermissions(wedding).canOpen,
    hotels: useWeddingPlacesPermissions(wedding).canOpen,
    rooms: useRoomPermissions(wedding).canOpen,
    // Whoever has the run of show has the day's console, with the parts of it that are theirs.
    today: runOfShow.canOpen,
    "run-of-show": runOfShow.canOpen,
    "check-in": useCheckInPermissions(wedding).canOpen,
    roster: useRosterPermissions(wedding).canOpen,
    incidents: useIncidentPermissions(wedding).canOpen,
    "lost-and-found": useLostPropertyPermissions(wedding).canOpen,
    production: useProductionPermissions(wedding).canOpen,
    readiness: useReadinessPermissions(wedding).canOpen,
    closing: useClosingPermissions(wedding).canOpen,
  };
  return WEDDING_PAGES.filter(({ value }) => canOpen[value]);
}
