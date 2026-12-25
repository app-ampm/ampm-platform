import { useStaffAccess } from "@ampm/api-client";

import { isEditableConfigKey } from "./configuration.edit";

/** The capability a Super Admin needs to change a rule; Finance may read them but not write. */
const CONFIG_UPDATE_PERMISSION = "admin.configurations.update";

/**
 * Whether the reader may change a rule here, by the key of its setting. The server decides again.
 *
 *   const canChange = useCanChangeRule();
 */
export function useCanChangeRule(): (settingKey: string) => boolean {
  const canEdit = useStaffAccess().holds(CONFIG_UPDATE_PERMISSION);
  return (settingKey) => canEdit && isEditableConfigKey(settingKey);
}
