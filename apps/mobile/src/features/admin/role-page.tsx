import type { ReactNode } from "react";

import type { RoleView } from "@ampm/core";
import { STAFF_ROLES } from "@ampm/policy";
import { Button, Screen, ScreenHeader, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";

import { RolePeople } from "./role-people";
import { RoleRights } from "./role-rights";
import { roleTypeLabel } from "./roles.format";
import type { RolesEditor } from "./use-roles-editor";

type Editor = Pick<RolesEditor, "startEdit" | "startDelete" | "startCopy">;

/** A role of the team's own starts most easily from one that is nearly right. */
function CopyCard({ onCopy }: { readonly onCopy: () => void }) {
  return (
    <Panel tone="ivory" title="Need something in between?" testID="role-copy-card">
      <Text>Copy this role and change what should differ. This one stays as it is.</Text>
      <Button variant="ink" fullWidth onPress={onCopy} testID="role-copy">
        Copy this role
      </Button>
    </Panel>
  );
}

export interface RolePageProps {
  readonly role: RoleView;
  readonly editor: Editor;
  readonly onBack: () => void;
  readonly tabBar?: ReactNode;
  /** The sheets the page's buttons open. */
  readonly children?: ReactNode;
}

/**
 * One role (ARole): what it can do, who has it, and the way to make another out of it. A role the team made can be
 * changed and removed; a built-in one can't. A Super Admin's is never offered as a start: there is nothing it can't
 * open.
 *
 *   <RolePage role={role} editor={editor} onBack={backToAll} />
 */
export function RolePage({ role, editor, onBack, tabBar, children }: RolePageProps) {
  const canCopy = role.roleKey !== STAFF_ROLES.SA.key;
  const header = (
    <ScreenHeader
      title={role.name}
      subtitle={role.isSystem ? "A built-in role" : roleTypeLabel(role.isSystem)}
      onBack={onBack}
      backLabel="Roles"
      actions={
        role.isSystem ? undefined : (
          <>
            <Button
              variant="destructive"
              onPress={() => editor.startDelete(role)}
              testID="role-manage-delete"
            >
              Remove it
            </Button>
            <Button
              variant="secondary"
              onPress={() => editor.startEdit(role)}
              testID="role-manage-edit"
            >
              Change this role
            </Button>
          </>
        )
      }
      testID="role-header"
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <PageColumns
        look="close"
        main={<RoleRights role={role} />}
        side={
          <>
            <RolePeople role={role} />
            {canCopy ? <CopyCard onCopy={() => editor.startCopy(role)} /> : null}
          </>
        }
        testID="role-page"
      />
      {children}
    </Screen>
  );
}
