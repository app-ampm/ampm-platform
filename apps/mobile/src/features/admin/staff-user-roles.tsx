import type { UseQueryResult } from "@tanstack/react-query";

import { useAssignableRoles, useAssignStaffRole, useUnassignStaffRole } from "@ampm/api-client";
import type { RoleView, StaffUserView } from "@ampm/core";
import { Button, Checkbox, Skeleton, Stack, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { refusalReason } from "./admin.format";

interface RolesBodyProps {
  readonly roles: UseQueryResult<RoleView[]>;
  readonly assignedKeys: readonly string[];
  readonly pending: boolean;
  readonly onToggle: (role: RoleView, assigned: boolean) => void;
}

/** Every role as a box, ticked when the person holds it. */
function RolesBody({ roles, assignedKeys, pending, onToggle }: RolesBodyProps) {
  if (roles.isPending) {
    return <Skeleton className="h-28 w-full" testID="staff-roles-loading" />;
  }
  if (roles.isError) {
    return (
      <Stack gap={2}>
        <Text tone="muted">We couldn’t load the roles.</Text>
        <Button variant="secondary" size="sm" onPress={() => void roles.refetch()}>
          Try again
        </Button>
      </Stack>
    );
  }
  return (
    <Stack gap={2}>
      {roles.data.map((role) => {
        const assigned = assignedKeys.includes(role.roleKey);
        return (
          <Checkbox
            key={role.id}
            label={role.name}
            checked={assigned}
            disabled={pending}
            onCheckedChange={() => onToggle(role, assigned)}
            testID={`role-${role.roleKey}`}
          />
        );
      })}
    </Stack>
  );
}

/**
 * A person's roles (Admin-People): every role as a box, ticked when they hold it. A tick calls the server,
 * which signs them out so the change counts at once, and says so in a toast; the page then shows what the
 * server kept.
 *
 *   <StaffUserRoles user={user} />
 */
export function StaffUserRoles({ user }: { readonly user: StaffUserView }) {
  const toast = useToast();
  const roles = useAssignableRoles();
  const assign = useAssignStaffRole(user.id);
  const unassign = useUnassignStaffRole(user.id);
  const pending = assign.isPending || unassign.isPending;
  const onError = (error: unknown): void =>
    void toast.show({ title: refusalReason(error, "We couldn’t change the role"), tone: "danger" });
  const toggle = (role: RoleView, assigned: boolean): void => {
    if (pending) return;
    const added = (): void => void toast.show({ title: `${role.name} added`, tone: "success" });
    const removed = (): void => void toast.show({ title: `${role.name} removed`, tone: "success" });
    if (assigned) unassign.mutate(role.id, { onSuccess: removed, onError });
    else assign.mutate({ roleId: role.id }, { onSuccess: added, onError });
  };
  return (
    <Panel title="What they can open" testID="staff-user-roles">
      <RolesBody roles={roles} assignedKeys={user.roles} pending={pending} onToggle={toggle} />
      <Text tone="muted" className="text-md">
        Changing a role signs them out, so it counts from the next time they sign in.
      </Text>
    </Panel>
  );
}
