import type { ReactNode } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { UseQueryResult } from "@tanstack/react-query";

import { useAssignableRoles } from "@ampm/api-client";
import type { RoleView } from "@ampm/core";
import { ConfirmSheet, EmptyState, QueryErrorState, Screen, type PageLink } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { RoleEditSheet } from "./role-edit-sheet";
import { RolePage } from "./role-page";
import { RolesTable } from "./roles-table";
import { RowsLoading } from "./rows-loading";
import { SettingsHeader } from "./settings-header";
import { useRolesEditor, type RolesEditor } from "./use-roles-editor";

export interface RolesScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

interface RolesBodyProps {
  readonly roles: UseQueryResult<RoleView[]>;
  readonly linkTo: (role: RoleView) => PageLink;
}

function RolesBody({ roles, linkTo }: RolesBodyProps) {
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
  return <RolesTable roles={roles.data} linkTo={linkTo} />;
}

/** The question before a role is removed: it changes what people can open at once. */
function RoleDeleteConfirm({ editor }: { readonly editor: RolesEditor }) {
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

/** The form that makes or changes a role, and the question before one goes. */
function RoleSheets({ editor }: { readonly editor: RolesEditor }) {
  return (
    <>
      <RoleEditSheet
        open={editor.editing !== null}
        role={editor.editing?.role ?? null}
        copyOf={editor.editing?.copyOf}
        onClose={editor.closeEditor}
      />
      <RoleDeleteConfirm editor={editor} />
    </>
  );
}

/**
 * What each role can open (ASettings, TW-91): every role against the eight things people ask about, and behind each row
 * the role's own page (ARole). Which one is open is in the address, so that the browser's way back closes it. A Super
 * Admin adds roles of the team's own and changes or removes them (D-036); the built-in ones can't be changed. The
 * server refuses everyone else.
 *
 *   <RolesScreen tabBar={<AppTabBar />} />
 */
export function RolesScreen({ tabBar }: RolesScreenProps) {
  const router = useRouter();
  const link = usePageLink();
  const { role: openKey } = useLocalSearchParams<{ role?: string }>();
  const roles = useAssignableRoles();
  const backToAll = (): void => router.dismissTo("/admin/roles");
  const editor = useRolesEditor(() => {
    if (openKey) backToAll();
  });
  const open = roles.data?.find(({ roleKey }) => roleKey === openKey);
  const sheets = <RoleSheets editor={editor} />;
  if (open) {
    return (
      <RolePage role={open} editor={editor} onBack={backToAll} tabBar={tabBar}>
        {sheets}
      </RolePage>
    );
  }
  const header = (
    <SettingsHeader
      title="Roles"
      subtitle="What someone can’t open, they don’t see at all"
      add={{ label: "Add a role", onPress: editor.startCreate, testID: "role-new" }}
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <RolesBody
        roles={roles}
        linkTo={({ roleKey }) => link({ pathname: "/admin/roles", params: { role: roleKey } })}
      />
      {sheets}
    </Screen>
  );
}
