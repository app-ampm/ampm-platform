import { useRouter } from "expo-router";
import type { UseQueryResult } from "@tanstack/react-query";

import { useStaffUser } from "@ampm/api-client";
import { formatDay, type StaffUserView } from "@ampm/core";
import { Columns, QueryErrorState, Screen, ScreenHeader, Stack, StatusChip } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { useGoToSignIn } from "@/navigation/sign-in";

import {
  lastHereLabel,
  roleSummary,
  signInCodeLabel,
  userStatusLabel,
  userStatusTone,
} from "./admin.format";
import { RowsLoading } from "./rows-loading";
import { StaffUserActions } from "./staff-user-actions";
import { StaffUserRoles } from "./staff-user-roles";

function personFacts(user: StaffUserView): readonly FactRow[] {
  return [
    { key: "email", label: "Email", value: user.email },
    { key: "phone", label: "Phone", value: user.phone },
    { key: "last-here", label: "Last here", value: lastHereLabel(user.lastLoginAt, new Date()) },
    { key: "code", label: "Sign-in code", value: signInCodeLabel(user) },
    { key: "added", label: "Added", value: formatDay(user.createdAt) },
  ];
}

function DetailBody({ user }: { readonly user: UseQueryResult<StaffUserView> }) {
  const goToSignIn = useGoToSignIn();
  if (user.isPending) return <RowsLoading testID="staff-user-loading" />;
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
  // Columns keeps the same tree at every width, so a role change still saving (its boxes held) carries
  // on when the window crosses 1024.
  return (
    <Columns ratios={[1, 1]} align="start" testID="staff-user-columns">
      <Panel title="About them" testID="staff-user-card">
        <FactRows items={personFacts(user.data)} />
      </Panel>
      <Stack gap={4.5}>
        <StaffUserRoles user={user.data} />
        <StaffUserActions user={user.data} />
      </Stack>
    </Columns>
  );
}

/**
 * One person of the team (Admin-People): their name with the state of the account after it and their
 * roles under it, then how to reach them beside what they can open and what a Super Admin can do about
 * their sign-in, stacked below 1024.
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
      backLabel="Everyone"
      title={data?.name ?? "Your team"}
      badge={
        data ? (
          <StatusChip label={userStatusLabel(data.status)} tone={userStatusTone(data.status)} />
        ) : undefined
      }
      subtitle={data ? roleSummary(data) : undefined}
    />
  );
  return (
    <Screen width="wide" header={header}>
      <DetailBody user={user} />
    </Screen>
  );
}
