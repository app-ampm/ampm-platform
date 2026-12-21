import type { RoleView } from "@ampm/core";
import { Sheet } from "@ampm/ui";

import { RoleDetail, RoleManageActions } from "./role-detail";

export interface RoleDetailSheetProps {
  readonly role: RoleView | null;
  readonly onClose: () => void;
  readonly onEdit: (role: RoleView) => void;
  readonly onDelete: (role: RoleView) => void;
}

/**
 * One role from the table: everything it can do, and the way to change or remove one the team made. A
 * built-in role has no actions: it can't be changed.
 *
 *   <RoleDetailSheet role={selected} onClose={close} onEdit={edit} onDelete={remove} />
 */
export function RoleDetailSheet({ role, onClose, onEdit, onDelete }: RoleDetailSheetProps) {
  const footer =
    role && !role.isSystem ? (
      <RoleManageActions role={role} onEdit={onEdit} onDelete={onDelete} />
    ) : undefined;
  return (
    <Sheet
      open={role !== null}
      onClose={onClose}
      title={role?.name ?? "Role"}
      size="full"
      testID="role-detail"
      footer={footer}
    >
      {role ? <RoleDetail role={role} /> : null}
    </Sheet>
  );
}
