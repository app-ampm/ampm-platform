import type { RoleView } from "@ampm/core";
import { Button, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";

import {
  capabilityGroups,
  permissionCountLabel,
  roleSubjects,
  roleTypeLabel,
  type CapabilityGroup,
} from "./roles.format";

/** One part of AMPM, and what the role may do with each kind of record in it. */
function RolePart({ group }: { readonly group: CapabilityGroup }) {
  return (
    <Stack gap={1}>
      <Text variant="heading" className="text-xl">
        {group.label}
      </Text>
      <FactRows
        items={roleSubjects(group).map((subject) => ({
          key: subject.key,
          label: subject.actions,
          value: subject.label,
          detail: subject.note,
        }))}
      />
    </Stack>
  );
}

/**
 * Everything one role can do, by the part of AMPM it is in: a line for each kind of record with what the
 * role may do to it.
 *
 *   <RoleDetail role={role} />
 */
export function RoleDetail({ role }: { readonly role: RoleView }) {
  const groups = capabilityGroups(role.capabilities);
  return (
    <Stack gap={5}>
      <Text tone="muted">
        {`${roleTypeLabel(role.isSystem)}. ${permissionCountLabel(role.capabilities.length)}.`}
      </Text>
      {groups.map((group) => (
        <RolePart key={group.module} group={group} />
      ))}
    </Stack>
  );
}

export interface RoleManageActionsProps {
  readonly role: RoleView;
  readonly onEdit: (role: RoleView) => void;
  readonly onDelete: (role: RoleView) => void;
}

/** Change or remove a role the team made. */
export function RoleManageActions({ role, onEdit, onDelete }: RoleManageActionsProps) {
  return (
    <Stack gap={2}>
      <Button fullWidth onPress={() => onEdit(role)} testID="role-manage-edit">
        Change this role
      </Button>
      <Button
        fullWidth
        variant="destructive"
        onPress={() => onDelete(role)}
        testID="role-manage-delete"
      >
        Remove it
      </Button>
    </Stack>
  );
}
