import type { MenuStatus } from "@ampm/core";

import { budgetReach } from "./budget";
import { decide, type PolicyPrincipal } from "./engine";
import { versionsStanding, type AnyVersion, type VersionsStanding } from "./shown-versions";
import { canTransition } from "./transitions";

const MENU = "menu";

/** A menu's status while it is not put away. */
export type MenuStanding = Exclude<MenuStatus, "closed">;

const STATUS: Readonly<Record<VersionsStanding, MenuStanding>> = {
  not_started: "draft",
  with_team: "draft",
  with_family: "review",
  agreed: "approved",
};

/**
 * Where a menu's versions put it (permission-matrix §7, D-378).
 *
 * @example
 * menuStanding([{ versionNumber: 1, status: "shared" }]); // "review"
 */
export const menuStanding = (versions: readonly AnyVersion[]): MenuStanding =>
  STATUS[versionsStanding(versions)];

/** The menu somebody would put away or bring back. */
interface MenuPlace {
  readonly projectId: string;
  readonly status: MenuStatus;
}

/**
 * Whether this person may put a menu away now (permission-matrix §7).
 *
 * @example
 * canCloseMenu(projectManager, { projectId, status: "review" }); // true on a wedding of theirs
 */
export const canCloseMenu = (
  principal: PolicyPrincipal,
  { projectId, status }: MenuPlace,
): boolean => canTransition(principal, MENU, status, "closed", { projectId }) !== null;

/** Whether this person may bring back one that was put away; where it then stands is its versions' to say. */
export const canReopenMenu = (
  principal: PolicyPrincipal,
  { projectId, status }: MenuPlace,
): boolean =>
  status === "closed" && canTransition(principal, MENU, status, "draft", { projectId }) !== null;

/** What somebody who reads a wedding's menus reads beside the dishes. */
export interface MenuExtras {
  /** What a plate costs: part of the wedding's budget (§5.7), so for whoever has a part in that. */
  readonly price: boolean;
  /** Which vendor cooks (§5.8). */
  readonly vendor: boolean;
  /** How many come and what they eat (§5.12 "Headcounts"). */
  readonly numbers: boolean;
}

/**
 * What this person reads of a menu beside its dishes: each is a right of its own.
 *
 * @example
 * menuExtras({ type: "staff", userId, roles: ["RG"], projectIds: [projectId] }, projectId);
 * // { price: false, vendor: false, numbers: true }
 */
export function menuExtras(principal: PolicyPrincipal, projectId: string): MenuExtras {
  const { all, sides } = budgetReach(principal, "read", projectId);
  const may = (key: string): boolean => decide(principal, key, { projectId }).allowed;
  return {
    price: all || sides.length > 0,
    vendor: may("vendors.vendor_assignments_client_decisions.read"),
    numbers: may("menus.headcounts.read"),
  };
}

/** Whether this person writes what a plate costs: whoever changes any line of the wedding's budget (§5.7). */
export function canPricePlates(principal: PolicyPrincipal, projectId: string): boolean {
  const { all, sides } = budgetReach(principal, "update", projectId);
  return all || sides.length > 0;
}
