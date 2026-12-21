import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useAssignableRoles } from "@ampm/api-client";
import type { RoleView } from "@ampm/core";
import { Button, ConfirmSheet, EmptyState, QueryErrorState, Screen } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { RoleDetailSheet } from "./role-detail-sheet";
import { RoleEditSheet } from "./role-edit-sheet";
import { RolesTable } from "./roles-table";
import { RowsLoading } from "./rows-loading";
import { SettingsHeader } from "./settings-header";
import { useRolesEditor } from "./use-roles-editor";

export interface RolesScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

interface RolesBodyProps {
  readonly roles: UseQueryResult<RoleView[]>;
  readonly onOpen: (role: RoleView) => void;
}

function RolesBody({ roles, onOpen }: RolesBodyProps) {
  const goToSignIn = useGoToSignIn();
  if (roles.isPending) return <RowsLoading testID="roles-loading" />;
  if (roles.isError) {
    return (
      <QueryErrorState
        error={roles.error}
        onRetry={() => void roles.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see the roles",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (roles.data.length === 0) {
    return (
      <EmptyState title="No roles yet" description="Add one to choose what someone can open." />
    );
  }
  return <RolesTable roles={roles.data} onOpen={onOpen} />;
}

/** The question before a role is removed: it changes what people can open at once. */
function RoleDeleteConfirm({ editor }: { readonly editor: ReturnType<typeof useRolesEditor> }) {
  return (
    <ConfirmSheet
      open={editor.deleting !== null}
      onClose={editor.cancelDelete}
      title={editor.deleting ? `Remove ${editor.deleting.name}?` : "Remove this role?"}
      description="Everyone who has it loses it straight away, and is signed out."
      confirmLabel="Remove the role"
      destructive
      loading={editor.deletePending}
      onConfirm={editor.confirmDelete}
      testID="role-delete"
    />
  );
}

/**
 * What each role can open (Admin-Roles, TW-91): every role against the eight things people ask about, and
 * behind each row everything the role can do. A Super Admin adds roles of the team's own and changes or
 * removes them (D-036); the built-in ones can't be changed. The server refuses everyone else.
 *
 *   <RolesScreen tabBar={<AppTabBar />} />
 */
export function RolesScreen({ tabBar }: RolesScreenProps) {
  const roles = useAssignableRoles();
  const editor = useRolesEditor();
  const header = (
    <SettingsHeader
      title="What each role can open"
      subtitle="What someone can’t open, they don’t see at all"
      actions={
        <Button icon="plus" onPress={editor.startCreate} testID="role-new">
          Add a role
        </Button>
      }
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <RolesBody roles={roles} onOpen={editor.openDetail} />
      <RoleDetailSheet
        role={editor.selected}
        onClose={editor.closeDetail}
        onEdit={editor.startEdit}
        onDelete={editor.startDelete}
      />
      <RoleEditSheet
        open={editor.editing !== null}
        role={editor.editing?.role ?? null}
        onClose={editor.closeEditor}
      />
      <RoleDeleteConfirm editor={editor} />
    </Screen>
  );
}
