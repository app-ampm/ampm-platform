import type { Href } from "expo-router";

import { useStaffAccess } from "@ampm/api-client";
import type { StaffApproval, WeddingProjectStaffView } from "@ampm/core";

import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { useDesignPermissions } from "@/features/wedding-designs/use-design-permissions";
import { useInvitationPermissions } from "@/features/wedding-invitations/use-invitation-permissions";
import { useMenuPermissions } from "@/features/wedding-menus/use-menu-permissions";
import { useVendorOptionPermissions } from "@/features/wedding-vendors/use-vendor-option-permissions";
import {
  weddingBudgetLineHref,
  weddingDesignHref,
  weddingInvitationHref,
  weddingMenuHref,
  weddingVendorHref,
} from "@/features/weddings/weddings.format";

/** The page of the thing a family is asked about, and what the way there says. */
export interface RecordPage {
  readonly href: Href;
  readonly label: string;
}

interface Place {
  readonly hrefOf: (weddingId: string, entityId: string) => Href;
  readonly label: string;
}

/** Where each kind of record is worked on. */
const PLACES = {
  hotel_enquiry: { hrefOf: (_wedding, at) => `/enquiries/${at}`, label: "Open the proposal" },
  vendor_assignment: { hrefOf: weddingVendorHref, label: "Open the vendor" },
  design_item: { hrefOf: weddingDesignHref, label: "Open the design" },
  invitation: { hrefOf: weddingInvitationHref, label: "Open the invitation" },
  menu: { hrefOf: weddingMenuHref, label: "Open the menu" },
  budget_line: { hrefOf: weddingBudgetLineHref, label: "Open the budget line" },
} as const satisfies Readonly<Record<string, Place>>;
type Worked = keyof typeof PLACES;

const isWorked = (entityType: string): entityType is Worked => Object.hasOwn(PLACES, entityType);

/**
 * Where the team works on what the family is asked about; null for someone who may not go there.
 *
 *   const pageOf = useRecordPages(wedding);
 *   pageOf(approval.opens); // { href: …, label: "Open the menu" }
 */
export function useRecordPages(
  wedding: WeddingProjectStaffView,
): (opens: StaffApproval["opens"]) => RecordPage | null {
  const canOpen: Readonly<Record<Worked, boolean>> = {
    hotel_enquiry: useStaffAccess().holds("consultancy.enquiries.read"),
    vendor_assignment: useVendorOptionPermissions(wedding).canOpen,
    design_item: useDesignPermissions(wedding).canOpen,
    invitation: useInvitationPermissions(wedding).canOpen,
    menu: useMenuPermissions(wedding).canOpen,
    budget_line: useBudgetPermissions(wedding).canOpen,
  };
  return ({ entityType, entityId }) => {
    if (!isWorked(entityType) || !canOpen[entityType]) return null;
    const { hrefOf, label } = PLACES[entityType];
    return { href: hrefOf(wedding.id, entityId), label };
  };
}
