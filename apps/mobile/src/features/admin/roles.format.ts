import type { CapabilityView, RoleView } from "@ampm/core";

/*
 * The words of the roles page (Admin-Roles): what a role holds, one permission in plain words, and a
 * role's permissions gathered by the part of AMPM they open. No fetching, no rules: the server decides
 * what a role may do.
 */

/** Who made the role: AMPM's own roles can't be changed, one a Super Admin made can. */
export function roleTypeLabel(isSystem: boolean): string {
  return isSystem ? "Built in" : "Made by your team";
}

/** "Opens nothing yet", "1 permission", "79 permissions". */
export function permissionCountLabel(count: number): string {
  if (count === 0) return "Opens nothing yet";
  return `${count} permission${count === 1 ? "" : "s"}`;
}

/** The parts of AMPM by the words the menu uses for them; a part added later shows its own name. */
const MODULE_LABEL: Record<string, string> = {
  admin: "Settings and history",
  budget: "Budget, contracts and invoices",
  closure: "Closing a wedding",
  consultancy: "Enquiries and proposals",
  creative: "Designs, approvals and chat",
  crm: "Leads, clients and payments",
  documents: "Files",
  functions: "Functions and the programme",
  guests: "Guests and invitations",
  hotels: "Hotels",
  menus: "Food",
  projects: "Weddings",
  reports: "Reports",
  rooms: "Rooms and transport",
  tasks: "Tasks",
  vendors: "Vendors",
};

export function moduleLabel(module: string): string {
  const spaced = module.replace(/_/g, " ");
  return MODULE_LABEL[module] ?? spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const ACTION_WORD: Record<string, string> = {
  read: "See",
  create: "Add",
  update: "Change",
  delete: "Remove",
  share: "Share",
  export: "Download",
  approve: "Approve",
};
/** The order a list of actions is read in, the mildest first. */
const ACTION_ORDER = Object.keys(ACTION_WORD);

const SCOPE_NOTE: Record<string, string> = {
  assigned: "Only on the weddings they’re on",
  own: "Only their own",
};

export function actionWord(action: string): string {
  return ACTION_WORD[action] ?? action;
}

/** How far a permission reaches when it isn't everywhere: "Only on the weddings they’re on". */
export function scopeNote(scope: string): string | undefined {
  return SCOPE_NOTE[scope];
}

/** What a permission is about, without the action and the scope the API writes round it. */
export function capabilitySubject(capability: Pick<CapabilityView, "label">): string {
  return capability.label.replace(/^\S+ — /, "").replace(/ \((assigned|own)\)$/, "");
}

/** One permission in words, for the box that grants it: "See: Family groups and guests". */
export function capabilityTitle(capability: Pick<CapabilityView, "label" | "action">): string {
  return `${actionWord(capability.action)}: ${capabilitySubject(capability)}`;
}

/** One part of AMPM with the permissions on it. */
export interface CapabilityGroup {
  readonly module: string;
  readonly label: string;
  readonly capabilities: readonly CapabilityView[];
}

const byLabel = (a: { label: string }, b: { label: string }): number =>
  a.label.localeCompare(b.label);

const byAction = (a: CapabilityView, b: CapabilityView): number =>
  ACTION_ORDER.indexOf(a.action) - ACTION_ORDER.indexOf(b.action);

/** By what they are about, then see before change. */
const bySubject = (a: CapabilityView, b: CapabilityView): number =>
  capabilitySubject(a).localeCompare(capabilitySubject(b)) || byAction(a, b);

/** Permissions gathered by the part of AMPM they are on, both in the order of the alphabet. */
export function capabilityGroups(capabilities: readonly CapabilityView[]): CapabilityGroup[] {
  const byModule = new Map<string, CapabilityView[]>();
  for (const capability of capabilities) {
    const list = byModule.get(capability.module) ?? [];
    list.push(capability);
    byModule.set(capability.module, list);
  }
  return [...byModule.entries()]
    .map(([module, items]) => ({
      module,
      label: moduleLabel(module),
      capabilities: [...items].sort(bySubject),
    }))
    .sort(byLabel);
}

/** What a role may do with one kind of record: "Guest list", "See, change". */
export interface RoleSubject {
  readonly key: string;
  readonly label: string;
  readonly actions: string;
  readonly note: string | undefined;
}

/**
 * A group's permissions as one line for each kind of record and reach, so that a role with 370 of them
 * can still be read.
 */
export function roleSubjects(group: CapabilityGroup): RoleSubject[] {
  const byRecord = new Map<string, CapabilityView[]>();
  for (const capability of group.capabilities) {
    const key = `${capability.resource}:${capability.scope}:${capabilitySubject(capability)}`;
    byRecord.set(key, [...(byRecord.get(key) ?? []), capability]);
  }
  return [...byRecord.entries()].flatMap(([key, items]) => {
    const first = items[0];
    if (!first) return [];
    const words = [...items].sort(byAction).map((item) => actionWord(item.action));
    return {
      key,
      label: capabilitySubject(first),
      actions: words.map((word, index) => (index === 0 ? word : word.toLowerCase())).join(", "),
      note: scopeNote(first.scope),
    };
  });
}

/** What a screen reader hears for a role: "Sales, built in, 79 permissions". */
export function roleSummary(role: RoleView): string {
  const count = permissionCountLabel(role.capabilities.length);
  return [role.name, roleTypeLabel(role.isSystem), count]
    .map((part, index) => (index === 0 ? part : part.charAt(0).toLowerCase() + part.slice(1)))
    .join(", ");
}
