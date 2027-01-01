import { useEffect, useState } from "react";

import { useCreateRole, useUpdateRole } from "@ampm/api-client";
import type { RoleView } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text, useToast } from "@ampm/ui";

import { CapabilityPicker } from "./capability-picker";

interface RoleDraft {
  readonly name: string;
  readonly capabilityIds: readonly string[];
}

/**
 * A change starts from the role as it is, and a new one empty or with what another role opens. What only a built-in
 * role may hold is not carried over: the server would refuse it.
 */
function draftFrom(role: RoleView | null, copyOf: RoleView | undefined): RoleDraft {
  const rights = role?.capabilities ?? copyOf?.capabilities ?? [];
  const carried = role ? rights : rights.filter(({ isEscalationLocked }) => !isEscalationLocked);
  return { name: role?.name ?? "", capabilityIds: carried.map(({ id }) => id) };
}

export interface RoleEditSheetProps {
  readonly open: boolean;
  /** The custom role being edited, or null to create a new one. */
  readonly role: RoleView | null;
  /** What a new one starts from: another role's rights, to be changed before it is saved. */
  readonly copyOf?: RoleView | undefined;
  readonly onClose: () => void;
}

/** The create/edit form's state, validation and submission; kept out of the view so each stays small. */
function useRoleForm({ open, role, copyOf, onClose }: RoleEditSheetProps) {
  const toast = useToast();
  const create = useCreateRole();
  const update = useUpdateRole();
  const [draft, setDraft] = useState<RoleDraft>(() => draftFrom(role, copyOf));
  const [showErrors, setShowErrors] = useState(false);
  // Re-seed the draft each time the sheet opens, so a new role starts clean and changing one shows its
  // current name and permissions.
  useEffect(() => {
    if (open) {
      setDraft(draftFrom(role, copyOf));
      setShowErrors(false);
    }
  }, [open, role, copyOf]);
  const name = draft.name.trim();
  const pending = create.isPending || update.isPending;
  const onError = (): void =>
    void toast.show({ title: "We couldn’t save the role", tone: "danger" });
  const onSuccess = (): void => {
    toast.show({ title: role ? "Role changed" : "Role added", tone: "success" });
    onClose();
  };
  const submit = (): void => {
    if (pending) return;
    if (name.length === 0) return setShowErrors(true);
    const body = { name, capabilityIds: [...draft.capabilityIds] };
    if (role) update.mutate({ roleId: role.id, body }, { onSuccess, onError });
    else create.mutate(body, { onSuccess, onError });
  };
  return {
    draft,
    setName: (value: string): void => setDraft((prev) => ({ ...prev, name: value })),
    setCapabilities: (ids: string[]): void => setDraft((prev) => ({ ...prev, capabilityIds: ids })),
    nameError: showErrors && name.length === 0 ? "Give the role a name" : undefined,
    pending,
    submit,
  };
}

/**
 * Adds a role of the team's own, or changes one (D-036): its name, and what it can open. The server makes
 * the role's key and refuses a permission only the built-in roles may hold.
 *
 *   <RoleEditSheet open={open} role={editing} onClose={close} />
 */
export function RoleEditSheet(props: RoleEditSheetProps) {
  const { open, role, copyOf, onClose } = props;
  const { draft, setName, setCapabilities, nameError, pending, submit } = useRoleForm(props);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={role ? `Change ${role.name}` : "Add a role"}
      size="full"
      testID="role-edit"
      footer={
        <Button fullWidth loading={pending} onPress={submit} testID="role-edit-submit">
          {role ? "Save" : "Add the role"}
        </Button>
      }
    >
      <Stack gap={4}>
        {copyOf ? (
          <Text>{`It starts with what a ${copyOf.name} can open. Change what should differ.`}</Text>
        ) : null}
        <Input
          label="What it’s called"
          required
          value={draft.name}
          onChangeText={setName}
          placeholder="e.g. Sales assistant"
          errorText={nameError}
          autoCapitalize="words"
          testID="role-name"
        />
        {/* Mount the 600+-capability picker only while open, so it never fetches in the background. */}
        {open ? <CapabilityPicker value={draft.capabilityIds} onChange={setCapabilities} /> : null}
      </Stack>
    </Sheet>
  );
}
