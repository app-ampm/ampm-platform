import { useState } from "react";

import { useDeleteRole } from "@ampm/api-client";
import type { RoleView } from "@ampm/core";
import { useToast } from "@ampm/ui";

interface Editing {
  /** The role being changed, or null for a new one. */
  readonly role: RoleView | null;
}

/**
 * Which of the roles page's sheets is open, and for which role: what it can do, the form that makes or
 * changes one, and the question before one is removed.
 *
 *   const editor = useRolesEditor();
 *   <RoleDetailSheet role={editor.selected} onEdit={editor.startEdit} … />
 */
export function useRolesEditor() {
  const toast = useToast();
  const remove = useDeleteRole();
  const [selected, setSelected] = useState<RoleView | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<RoleView | null>(null);
  const confirmDelete = (): void => {
    if (!deleting || remove.isPending) return;
    const { id, name } = deleting;
    remove.mutate(id, {
      onSuccess: () => {
        toast.show({ title: `${name} removed`, tone: "success" });
        setDeleting(null);
      },
      onError: () => toast.show({ title: "We couldn’t remove the role", tone: "danger" }),
    });
  };
  return {
    selected,
    editing,
    deleting,
    deletePending: remove.isPending,
    openDetail: (role: RoleView): void => setSelected(role),
    closeDetail: (): void => setSelected(null),
    startCreate: (): void => setEditing({ role: null }),
    startEdit: (role: RoleView): void => {
      setSelected(null);
      setEditing({ role });
    },
    startDelete: (role: RoleView): void => {
      setSelected(null);
      setDeleting(role);
    },
    closeEditor: (): void => setEditing(null),
    cancelDelete: (): void => setDeleting(null),
    confirmDelete,
  };
}
