import { useState } from "react";
import { useRouter } from "expo-router";
import type { UseQueryResult } from "@tanstack/react-query";

import { useMe, useStaffAccess, useStaffUser } from "@ampm/api-client";
import { formatDay, type StaffUserView } from "@ampm/core";
import { Button, QueryErrorState, Screen, ScreenHeader } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { StatusMark } from "@/components/status-mark";
import { useGoToSignIn } from "@/navigation/sign-in";

import {
  hasSignIn,
  lastHereLabel,
  roleSummary,
  signInCodeLabel,
  userStatusLabel,
  userStatusTone,
} from "./admin.format";
import { EditStaffSheet } from "./edit-staff-sheet";
import { RowsLoading } from "./rows-loading";
import { StaffUserActions } from "./staff-user-actions";
import { StaffUserRoles } from "./staff-user-roles";

/** When they were last here and whether they use a code, for whoever looks after the logins. */
function signInFacts(user: StaffUserView): readonly FactRow[] {
  if (!hasSignIn(user)) return [];
  return [
    { key: "code", label: "Sign-in code", value: signInCodeLabel(user) },
    { key: "last-here", label: "Last here", value: lastHereLabel(user.lastLoginAt, new Date()) },
  ];
}

function personFacts(user: StaffUserView): readonly FactRow[] {
  return [
    { key: "email", label: "Email", value: user.email },
    { key: "phone", label: "Phone", value: user.phone },
    { key: "account", label: "Account", value: userStatusLabel(user) },
    ...signInFacts(user),
    { key: "added", label: "Added", value: formatDay(user.createdAt) },
  ];
}

/** How to reach them and since when they are here, with Edit for a reader who may correct it. */
function AboutThem({
  user,
  canEdit = false,
}: {
  readonly user: StaffUserView;
  readonly canEdit?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <Panel
      title="About them"
      trailing={
        canEdit ? (
          <Button
            variant="secondary"
            size="sm"
            onPress={() => setEditing(true)}
            testID="edit-staff-open"
          >
            Edit
          </Button>
        ) : undefined
      }
      testID="staff-user-card"
    >
      <FactRows isNarrow items={personFacts(user)} />
      <EditStaffSheet user={user} open={editing} onClose={() => setEditing(false)} />
    </Panel>
  );
}

function DetailBody({ user }: { readonly user: UseQueryResult<StaffUserView> }) {
  const goToSignIn = useGoToSignIn();
  const isReaderPending = useMe().isPending;
  const canChange = useStaffAccess().can("admin.staff_users.update");
  if (user.isPending || isReaderPending) return <RowsLoading testID="staff-user-loading" />;
  if (user.isError) {
    return (
      <QueryErrorState
        error={user.error}
        onRetry={() => void user.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see this person" }}
        notFound={{
          title: "We can’t find this person",
          description: "Their account may have been removed.",
        }}
      />
    );
  }
  // Every staff role may read a colleague; only a role that may change them is offered the changes.
  if (!canChange) return <AboutThem user={user.data} />;
  // The columns keep the same tree at every width, so a role change still saving (its boxes held) carries on when the
  // window crosses 1024.
  return (
    <PageColumns
      look="close"
      main={<StaffUserRoles user={user.data} />}
      side={
        <>
          <AboutThem user={user.data} canEdit />
          <StaffUserActions user={user.data} />
        </>
      }
      testID="staff-user-columns"
    />
  );
}

/** The state of an account nobody can use as it is; one that is in use says nothing. */
function Standing({ user }: { readonly user: StaffUserView }) {
  if (user.status === "active") return null;
  return <StatusMark label={userStatusLabel(user)} tone={userStatusTone(user)} />;
}

/**
 * One person of the team (after APeople): their name and roles, then what they can open beside how to reach them (and
 * Edit) and what can be done about their sign-in. Only a role that may change people is offered any of the changes.
 *
 *   <StaffUserDetailScreen userId={id} />
 */
export function StaffUserDetailScreen({ userId }: { readonly userId: string }) {
  const router = useRouter();
  const user = useStaffUser(userId);
  const data = user.data;
  const header = (
    <ScreenHeader
      testID="staff-user-header"
      onBack={() => router.dismissTo("/admin/users")}
      backLabel="People"
      title={data?.name ?? "Your team"}
      badge={data ? <Standing user={data} /> : undefined}
      subtitle={data ? roleSummary(data) : undefined}
    />
  );
  return (
    <Screen width="wide" header={header}>
      <DetailBody user={user} />
    </Screen>
  );
}
