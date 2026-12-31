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

/** What else people ask of one role, which the table has no room for. */
const MORE_AREAS: readonly RoleArea[] = [
  { key: "identity", label: "Guests’ ID", resource: "guests.identity_documents" },
  { key: "settings", label: "Settings", resource: "admin.configurations" },
];

type Capability = Pick<CapabilityView, "module" | "resource" | "action" | "scope">;

const heldIn = (capabilities: readonly Capability[], { resource }: RoleArea) =>
  capabilities.filter((capability) => `${capability.module}.${capability.resource}` === resource);

/** How far these permissions reach into an area. */
export function reachInto(capabilities: readonly Capability[], area: RoleArea): RoleReach {
  const held = heldIn(capabilities, area);
  if (held.length === 0) return "none";
  const everywhere = held.filter((capability) => capability.scope === "all");
  if (everywhere.length === 0) return "theirs";
  return everywhere.some((capability) => capability.action === "update") ? "all" : "read";
}

const REACH_WORD: Readonly<Record<RoleReach, string>> = {
  all: "All",
  read: "Read",
  theirs: "Theirs",
  none: "No",
};

/** A cell of the table: "All", "Theirs", "No"; "Yes" for whoever sees what AMPM pays. */
export function reachWord(reach: RoleReach, isCost = false): string {
  return isCost && (reach === "all" || reach === "read") ? "Yes" : REACH_WORD[reach];
}

/** What a role may do with one thing, for the role's own page: "Change", "Read", "No". */
export interface RoleRight {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  /** How far, where it is not everywhere: "Only the weddings they’re on". */
  readonly note: string | undefined;
  readonly tone: "success" | "info" | "neutral";
}

const CHANGES: readonly string[] = ["create", "update", "delete", "approve"];

/** A role in the ten things people ask about, in the table's order. */
export function roleRights(capabilities: readonly Capability[]): readonly RoleRight[] {
  return [...ROLE_AREAS, ...MORE_AREAS].map((area) => {
    const held = heldIn(capabilities, area);
    const { key, label } = area;
    if (held.length === 0) return { key, label, value: "No", note: undefined, tone: "neutral" };
    const isEverywhere = held.some(({ scope }) => scope === "all");
    const canChange = held.some(({ action }) => CHANGES.includes(action));
    return {
      key,
      label,
      value: canChange ? "Change" : "Read",
      note: isEverywhere ? undefined : "Only the weddings they’re on",
      tone: canChange ? "success" : "info",
    };
  });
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
