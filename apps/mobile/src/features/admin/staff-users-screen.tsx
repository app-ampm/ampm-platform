import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useStaffAccess, useStaffUsers } from "@ampm/api-client";
import type { StaffUserPage } from "@ampm/core";
import { Columns, EmptyState, QueryErrorState, Screen, Stack, Text, type PageLink } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { peopleLine, peopleMatching } from "./admin.format";
import { InviteStaffSheet } from "./invite-staff-sheet";
import { RowsLoading } from "./rows-loading";
import { SettingsHeader } from "./settings-header";
import { StaffUsersTable } from "./staff-users-table";

export interface StaffUsersScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/** Who may open identity papers, and what to do when someone leaves. */
function TeamNotes() {
  return (
    <Columns ratios={[1, 1]} align="stretch" gap={6}>
      <NotePanel
        icon="lock"
        title="Who can open ID papers"
        text="You allow it one wedding at a time, on its People page. We tell every Super Admin each time somebody opens one."
      />
      <NotePanel
        icon="users"
        title="Someone leaving?"
        text="Turn their account off on their page. They’re signed out on every device straight away, their work stays, and you can turn it back on later."
        testID="someone-leaving"
      />
    </Columns>
  );
}

interface LoadedProps {
  readonly page: StaffUserPage;
  readonly words: string;
  /** Whether the reader may change people: only they send an invite again and read what to do when one leaves. */
  readonly canChange: boolean;
  readonly linkTo: (userId: string) => PageLink;
}

/** The team as a table, narrowed to the search. */
function StaffUsersLoaded({ page, words, canChange, linkTo }: LoadedProps) {
  const found = peopleMatching(page.items, words);
  if (page.items.length === 0) {
    return (
      <EmptyState
        title="Nobody here yet"
        description="Invite your team, and choose what each of them can open."
      />
    );
  }
  return (
    <Stack gap={8}>
      {found.length > 0 ? (
        <StaffUsersTable users={found} canInvite={canChange} linkTo={linkTo} />
      ) : (
        <EmptyState
          reason="noMatch"
          title="Nobody by that name"
          description="Try part of their name or email."
        />
      )}
      {page.nextCursor ? (
        <Text tone="muted">{`These are the newest ${page.items.length} people.`}</Text>
      ) : null}
      {canChange ? <TeamNotes /> : null}
    </Stack>
  );
}

interface BodyProps extends Omit<LoadedProps, "page"> {
  readonly users: UseQueryResult<StaffUserPage>;
}

function StaffUsersBody({ users, ...loaded }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (users.isPending) return <RowsLoading testID="staff-users-loading" />;
  if (users.isError) {
    return (
      <QueryErrorState
        error={users.error}
        onRetry={() => void users.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see your team",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  return <StaffUsersLoaded page={users.data} {...loaded} />;
}

/**
 * The team (APeople, TW-90): everyone with a staff account, what they do, whether they sign in with a code and when
 * they were last here; then who may open identity papers and what to do when someone leaves. Only a Super Admin
 * invites and changes people, so only they are offered it. The invite sheet stands above the table, so a draft
 * survives a turned tablet.
 *
 *   <StaffUsersScreen tabBar={<AppTabBar />} />
 */
export function StaffUsersScreen({ tabBar }: StaffUsersScreenProps) {
  const link = usePageLink();
  const users = useStaffUsers();
  const [words, setWords] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const access = useStaffAccess();
  const linkTo = (userId: string): PageLink =>
    link({ pathname: "/admin/users/[userId]", params: { userId } });
  const header = (
    <SettingsHeader
      title="People"
      subtitle={peopleLine(users.data)}
      testID="staff-users-header"
      search={{ label: "Name or email", words, onSearch: setWords, testID: "staff-users-search" }}
      add={
        access.can("admin.staff_users.create")
          ? {
              label: "Invite someone",
              onPress: () => setInviteOpen(true),
              testID: "invite-staff-open",
            }
          : undefined
      }
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <StaffUsersBody
        users={users}
        words={words}
        canChange={access.can("admin.staff_users.update")}
        linkTo={linkTo}
      />
      <InviteStaffSheet open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </Screen>
  );
}
