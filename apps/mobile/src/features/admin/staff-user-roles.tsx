import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useAssignableRoles, useAssignStaffRole, useUnassignStaffRole } from "@ampm/api-client";
import type { RoleView, StaffUserView } from "@ampm/core";
import { STAFF_ROLES } from "@ampm/policy";
import { Button, Checkbox, Skeleton, Stack, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";
import type { CodeAgain } from "@/components/use-code-again";

import { AccessQuestion } from "./access-question";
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

/** Giving a role, which asks first, and taking one away, which does not; each outcome is a toast. */
function useRoleChanges(user: StaffUserView) {
  const toast = useToast();
  const assign = useAssignStaffRole(user.id);
  const unassign = useUnassignStaffRole(user.id);
  const [asked, setAsked] = useState<RoleView>();
  const [isAsking, setAsking] = useState(false);
  const pending = assign.isPending || unassign.isPending;
  const onError = (error: unknown): void =>
    void toast.show({ title: refusalReason(error, "We couldn’t change the role"), tone: "danger" });
  const say = (title: string): void => void toast.show({ title, tone: "success" });
  return {
    ...{ asked, isAsking, pending, isGiving: assign.isPending },
    close: (): void => setAsking(false),
    toggle: (role: RoleView, assigned: boolean): void => {
      if (pending) return;
      if (assigned) {
        unassign.mutate(role.id, { onSuccess: () => say(`${role.name} removed`), onError });
        return;
      }
      setAsked(role);
      setAsking(true);
    },
    give: (role: RoleView, code: { readonly code?: string }, isShown: CodeAgain["refused"]): void =>
      assign.mutate(
        { roleId: role.id, ...code },
        {
          onSuccess: () => {
            say(`${role.name} added`);
            setAsking(false);
          },
          onError: (error) => {
            if (isShown(error)) return;
            onError(error);
            setAsking(false);
          },
        },
      ),
  };
}

const COUNTS_FROM = "It signs them out, so it counts from the next time they sign in.";

/** What giving the role means. The Super Admin's is said in full: there is nothing it can't change. */
const givingWords = (role: RoleView): string =>
  role.roleKey === STAFF_ROLES.SA.key
    ? `A Super Admin can open and change everything, and give this role to others. We tell every Super Admin. ${COUNTS_FROM}`
    : COUNTS_FROM;

/**
 * A person's roles (Admin-People): every role as a box, ticked when they hold it. Ticking one asks first, with the
 * code of the authenticator app (D-447). The server signs the person out so the change counts at once, and a toast says
 * so; the page then shows what the server kept.
 *
 *   <StaffUserRoles user={user} />
 */
export function StaffUserRoles({ user }: { readonly user: StaffUserView }) {
  const roles = useAssignableRoles();
  const { asked, isAsking, isGiving, pending, close, toggle, give } = useRoleChanges(user);
  return (
    <Panel title="What they can open" testID="staff-user-roles">
      <RolesBody roles={roles} assignedKeys={user.roles} pending={pending} onToggle={toggle} />
      <Text tone="muted" className="text-md">
        Changing a role signs them out, so it counts from the next time they sign in.
      </Text>
      {asked ? (
        <AccessQuestion
          open={isAsking}
          onClose={close}
          title={`Give ${user.name} the ${asked.name} role?`}
          description={givingWords(asked)}
          confirmLabel="Give the role"
          loading={isGiving}
          onConfirm={(code, isShown) => give(asked, code, isShown)}
          testID="give-role"
        />
      ) : null}
    </Panel>
  );
}
