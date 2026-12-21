import { listInWords, type CapabilityView, type RoleView } from "@ampm/core";

/*
 * The roles table (Admin-Roles): how far each role reaches into the eight things people ask about, read
 * from the permissions the role holds, never from its name. A role made by the team reads the same way.
 */

/**
 * How far a role reaches into one thing: `all` sees and changes every one, `read` sees them, `theirs`
 * sees those of the weddings they are on, `none` never sees it.
 */
export type RoleReach = "all" | "read" | "theirs" | "none";

export interface RoleArea {
  readonly key: string;
  readonly label: string;
  /** The permission row that answers for the area: `module.resource` of the matrix. */
  readonly resource: string;
  /** What AMPM pays, which the table marks in gold. */
  readonly isCost?: boolean | undefined;
}

export const ROLE_AREAS: readonly RoleArea[] = [
  { key: "leads", label: "Leads", resource: "crm.leads" },
  { key: "hotels", label: "Hotels", resource: "hotels.hotel_profiles_client_fields" },
  { key: "weddings", label: "Weddings", resource: "projects.wedding_projects" },
  { key: "guests", label: "Guests", resource: "guests.family_groups_guests_standard" },
  { key: "vendors", label: "Vendors", resource: "vendors.vendor_profiles_client_fields" },
  { key: "money", label: "Money", resource: "crm.payments_inbound" },
  {
    key: "hotel-cost",
    label: "Hotel cost",
    resource: "consultancy.hotel_proposals_internal_amounts",
    isCost: true,
  },
  {
    key: "vendor-cost",
    label: "Vendor cost",
    resource: "vendors.vendor_proposals_internal_cost",
    isCost: true,
  },
];

export interface ReachMeaning {
  readonly reach: RoleReach;
  readonly isCost: boolean;
  readonly meaning: string;
}

/** The key under the table, in the order the table uses them. */
export const REACH_LEGEND: readonly ReachMeaning[] = [
  { reach: "all", isCost: false, meaning: "Sees and changes everything" },
  { reach: "read", isCost: false, meaning: "Sees, can’t change" },
  { reach: "theirs", isCost: false, meaning: "Only the weddings they’re on" },
  { reach: "read", isCost: true, meaning: "Sees what we pay" },
];

/** How far these permissions reach into an area. */
export function reachInto(
  capabilities: readonly Pick<CapabilityView, "module" | "resource" | "action" | "scope">[],
  area: RoleArea,
): RoleReach {
  const held = capabilities.filter(
    (capability) => `${capability.module}.${capability.resource}` === area.resource,
  );
  if (held.length === 0) return "none";
  const everywhere = held.filter((capability) => capability.scope === "all");
  if (everywhere.length === 0) return "theirs";
  return everywhere.some((capability) => capability.action === "update") ? "all" : "read";
}

const LEAD_IN: readonly { readonly reach: RoleReach; readonly text: string }[] = [
  { reach: "all", text: "All" },
  { reach: "read", text: "Reads" },
  { reach: "theirs", text: "Theirs" },
];

/** A role's line of the table in words, for a phone: "All: leads. Reads: hotels, weddings and money." */
export function reachInWords(role: Pick<RoleView, "capabilities">): string {
  const reaches = ROLE_AREAS.map((area) => ({ area, reach: reachInto(role.capabilities, area) }));
  if (reaches.every(({ reach }) => reach === "all")) return "Sees and changes everything";
  const parts = LEAD_IN.flatMap(({ reach, text }) => {
    const areas = reaches.filter((entry) => entry.reach === reach);
    const names = areas.map(({ area }) => area.label.toLowerCase());
    return names.length > 0 ? `${text}: ${listInWords(names)}.` : [];
  });
  return parts.length > 0 ? parts.join(" ") : "None of the eight main areas";
}
