import { useState } from "react";

import { useDeleteRole } from "@ampm/api-client";
import type { RoleView } from "@ampm/core";
import { useToast } from "@ampm/ui";

interface Editing {
  /** The role being changed, or null for a new one. */
  readonly role: RoleView | null;
  /** What a new one starts from: another role's rights. */
  readonly copyOf?: RoleView | undefined;
}

/**
 * Which of the roles page's sheets is open, and for which role: the form that makes or changes one, and the question
 * before one is removed.
 *
 *   const editor = useRolesEditor(backToAll);
 *   <Button onPress={() => editor.startEdit(role)}>Change this role</Button>
 */
export function useRolesEditor(onRemoved: () => void) {
  const toast = useToast();
  const remove = useDeleteRole();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<RoleView | null>(null);
  const confirmDelete = (): void => {
    if (!deleting || remove.isPending) return;
    const { id, name } = deleting;
    remove.mutate(id, {
      onSuccess: () => {
        toast.show({ title: `${name} removed`, tone: "success" });
        setDeleting(null);
        onRemoved();
      },
      onError: () => toast.show({ title: "We couldn’t remove the role", tone: "danger" }),
    });
  };
  return {
    editing,
    deleting,
    deletePending: remove.isPending,
    startCreate: (): void => setEditing({ role: null }),
    startCopy: (copyOf: RoleView): void => setEditing({ role: null, copyOf }),
    startEdit: (role: RoleView): void => setEditing({ role }),
    startDelete: (role: RoleView): void => setDeleting(role),
    closeEditor: (): void => setEditing(null),
    cancelDelete: (): void => setDeleting(null),
    confirmDelete,
  };
}

export type RolesEditor = ReturnType<typeof useRolesEditor>;
