import { isFeatureOn, useMe } from "@ampm/api-client";
import {
  GUESTS_FEATURE,
  WEDDINGS_FEATURE,
  type MenuDetail,
  type WeddingProjectStaffView,
} from "@ampm/core";
import {
  can,
  canCloseMenu,
  canPricePlates,
  canReopenMenu,
  type PolicyPrincipal,
} from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

const MENUS = "menus.menus_versions_items";

/** What the person may do with one menu as it stands. A version's own part of it is what a draft still allows. */
export interface MenuRights {
  /** Change what it is called, what it is for and who cooks, and the dishes of a draft. */
  readonly canEdit: boolean;
  /** Write what a plate costs and the line of the budget it is paid from. */
  readonly canPrice: boolean;
  /** Start the next version; there is one in the making at a time. */
  readonly canStart: boolean;
  /** Show a draft to the family; never while the wedding is on hold, when they answer nothing. */
  readonly canShare: boolean;
  /** Take back what the family is deciding on. */
  readonly canTakeBack: boolean;
  /** Take a draft off, or a menu the family never saw. */
  readonly canDelete: boolean;
  readonly canPutAway: boolean;
  readonly canBringBack: boolean;
}

export interface MenuPermissions {
  /** Whether the wedding has a Menus tab for them. */
  readonly canOpen: boolean;
  readonly canAdd: boolean;
  /** Write what a plate costs on one that is not there yet. */
  readonly canPrice: boolean;
  readonly rightsOn: (menu: Pick<MenuDetail, "status">) => MenuRights;
}

interface Asked {
  /** Null for somebody who has no menus at all: nobody known yet, or the guests are switched off. */
  readonly principal: PolicyPrincipal | null;
  readonly projectId: string;
  /** Not finished. */
  readonly isOpen: boolean;
  /** Nor on hold. */
  readonly isUnderWay: boolean;
}

function rightsOf(asked: Asked, { status }: Pick<MenuDetail, "status">): MenuRights {
  const { principal, projectId, isOpen, isUnderWay } = asked;
  const isInUse = isOpen && status !== "closed";
  const may = (action: string): boolean =>
    isInUse && principal !== null && can(principal, `${MENUS}.${action}`, { projectId });
  const place = { projectId, status };
  return {
    canEdit: may("update"),
    canPrice: may("update") && principal !== null && canPricePlates(principal, projectId),
    canStart: may("create"),
    canShare: isUnderWay && may("share"),
    canTakeBack: may("share"),
    canDelete: may("delete"),
    canPutAway: isOpen && principal !== null && canCloseMenu(principal, place),
    canBringBack: isOpen && principal !== null && canReopenMenu(principal, place),
  };
}

/**
 * What the person may do with the menus of a wedding (permission-matrix §5.12 and §7, D-378): its Project Manager, its
 * Vendor Coordinator and the Super Admin write one, the first and the last show it to the family, and the rest of its
 * team reads. Nothing changes on a finished wedding, and there are none while the guests are switched off. The server
 * decides.
 *
 *   const { canAdd, rightsOn } = useMenuPermissions(wedding);
 *   const { canShare } = rightsOn(menu);
 */
export function useMenuPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): MenuPermissions {
  const me = useMe().data;
  const person = useWeddingPrincipal()(wedding);
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, GUESTS_FEATURE);
  const principal = isOn ? person : null;
  const projectId = wedding.id;
  const isOpen = wedding.status !== "closed";
  const isUnderWay = isOpen && wedding.status !== "on_hold";
  const may = (action: string): boolean =>
    principal !== null && can(principal, `${MENUS}.${action}`, { projectId });
  return {
    canOpen: may("read"),
    canAdd: isOpen && may("create"),
    canPrice: principal !== null && canPricePlates(principal, projectId),
    rightsOn: (menu) => rightsOf({ principal, projectId, isOpen, isUnderWay }, menu),
  };
}
