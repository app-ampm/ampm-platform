import { useAssignableRoles, useStaffAccess } from "@ampm/api-client";
import { listInWords, type CapabilityView } from "@ampm/core";

import { isEditableConfigKey } from "./configuration.edit";

/** The capability a Super Admin needs to change a rule; Finance may read them but not write. */
const CONFIG_UPDATE_PERMISSION = "admin.configurations.update";
/** What each role holds: the Super Admin's to read. */
const ROLES_READ_PERMISSION = "admin.roles.read";

/**
 * Whether the reader may change a rule here, by the key of its setting. The server decides again.
 *
 *   const canChange = useCanChangeRule();
 */
export function useCanChangeRule(): (settingKey: string) => boolean {
  const canEdit = useStaffAccess().holds(CONFIG_UPDATE_PERMISSION);
  return (settingKey) => canEdit && isEditableConfigKey(settingKey);
}

/** The rights that change a setting, as a role lists them; the scope after them is the server's. */
const changesRules = ({ module, resource, action }: CapabilityView): boolean =>
  `${module}.${resource}.${action}` === CONFIG_UPDATE_PERMISSION;

/**
 * Who may change the rules, as the server has it: the roles that hold the right to, for whoever may read what each role
 * holds, and a Super Admin for the others.
 */
export function useWhoCanChange(): string {
  const access = useStaffAccess();
  const canRead = access.holds(ROLES_READ_PERMISSION);
  const roles = useAssignableRoles({ enabled: canRead }).data ?? [];
  const names = roles
    .filter(({ capabilities }) => capabilities.some(changesRules))
    .map(({ name }) => name);
  const kept = "Every change is kept in the history.";
  if (names.length > 0) return `${listInWords(names)}. ${kept}`;
  return access.holds(CONFIG_UPDATE_PERMISSION)
    ? `You can. ${kept}`
    : `You can read them. A Super Admin changes them. ${kept}`;
}
