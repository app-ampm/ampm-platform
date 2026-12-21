import { staffRoleNames } from "@ampm/api-client";
import {
  entitlementModuleLabel,
  formatDay,
  listInWords,
  type MeResponse,
  type PortalPlan,
} from "@ampm/core";
import type { FactListItem } from "@ampm/ui";

/** The side a client speaks for, from their wedding. */
const SIDE = { bride: "For the bride’s side", groom: "For the groom’s side" } as const;

/**
 * Who the person is, in the line under their name: the team member's roles, the side a client speaks for,
 * or that this is a demo.
 *
 *   personLine(me) // "Sales / Relationship Manager"
 */
export function personLine(me: MeResponse): string | null {
  const { principal, memberships } = me;
  if (principal.type === "staff") {
    return listInWords(staffRoleNames(me).map((role) => role.name)) || "AMPM’s team";
  }
  if (me.isDemo || principal.type === "demo") return "Demo account";
  const side = memberships.find((membership) => membership.clientSide)?.clientSide;
  return side ? SIDE[side] : null;
}

/** How AMPM reaches the person: what is on their account, and what is missing said plainly. */
export function contactFacts(me: MeResponse): readonly FactListItem[] {
  const { email, phone } = me.principal;
  return [
    { key: "mobile", label: "Mobile", title: phone ?? "Not on your account yet" },
    { key: "email", label: "Email", title: email ?? "Not on your account yet" },
  ];
}

/** "Open until 5 Dec 2026", "Ended on 5 Dec 2026", or where the plan stands when it is neither. */
function searchState(plan: PortalPlan): string {
  const term = plan.current;
  if (!term) return "Not started";
  if (term.status === "suspended") return "Paused";
  if (term.status === "expired" || term.status === "cancelled") {
    return term.endsAt ? `Ended on ${formatDay(term.endsAt)}` : "Ended";
  }
  return term.endsAt ? `Open until ${formatDay(term.endsAt)}` : "Open";
}

/** The plan at a glance: how long the hotels are open, and what else it opens. */
export function planFacts(plan: PortalPlan, me: MeResponse): readonly FactListItem[] {
  const { modules, readOnlyModules } = me.entitlements;
  const open = modules.filter((module) => !readOnlyModules.includes(module));
  const facts: FactListItem[] = [{ key: "search", label: "Hotels", title: searchState(plan) }];
  if (open.length > 0) {
    facts.push({
      key: "open",
      label: "Open",
      title: open.map(entitlementModuleLabel).join(", "),
    });
  }
  if (readOnlyModules.length > 0) {
    facts.push({
      key: "read",
      label: "To read",
      title: readOnlyModules.map(entitlementModuleLabel).join(", "),
    });
  }
  return facts;
}
