import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useStaffAccess, useStaffUsers } from "@ampm/api-client";
import type { StaffUserPage, StaffUserView } from "@ampm/core";
import {
  Button,
  Columns,
  EmptyState,
  QueryErrorState,
  Screen,
  Stack,
  Text,
  useLayoutAt,
  type PageLink,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { SearchField } from "@/components/search-field";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { peopleMatching, peopleTitle } from "./admin.format";
import { InviteStaffSheet } from "./invite-staff-sheet";
import { RowsLoading } from "./rows-loading";
import { SettingsHeader } from "./settings-header";
import { StaffInvitesPanel } from "./staff-invites-panel";
import { StaffUsersList } from "./staff-users-list";
import { StaffUsersTable } from "./staff-users-table";

export interface StaffUsersScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

function WhenSomeoneLeaves() {
  return (
    <Panel tone="night" title="When someone leaves">
      <Text tone="muted">
        Turn their account off on their page. They’re signed out on every device straight away, and
        you can turn it back on later.
      </Text>
    </Panel>
  );
}

/** Whoever has not taken up their invite, beside what to do when someone leaves. */
function TeamNotes({ users }: { readonly users: readonly StaffUserView[] }) {
  const invited = users.filter((user) => user.status === "invited");
  if (invited.length === 0) return <WhenSomeoneLeaves />;
  return (
    <Columns ratios={[1, 1]} align="start" gap={4.5}>
      <StaffInvitesPanel invited={invited} />
      <WhenSomeoneLeaves />
    </Columns>
  );
}

interface LoadedProps {
  readonly page: StaffUserPage;
  readonly words: string;
  /** Whether the reader may change people: who has not signed in yet, and what to do when one leaves. */
  readonly canChange: boolean;
  readonly linkTo: (userId: string) => PageLink;
}

/** The team as a table, or as rows on a phone, narrowed to the search. */
function StaffUsersLoaded({ page, words, canChange, linkTo }: LoadedProps) {
  const isTable = useLayoutAt("md");
  const Directory = isTable ? StaffUsersTable : StaffUsersList;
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
    <Stack gap={4.5}>
      {found.length > 0 ? (
        <Directory users={found} linkTo={linkTo} />
      ) : (
        <EmptyState title="Nobody by that name" description="Try part of their name or email." />
      )}
      {page.nextCursor ? (
        <Text tone="muted">{`These are the newest ${page.items.length} people.`}</Text>
      ) : null}
      {canChange ? <TeamNotes users={page.items} /> : null}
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

interface HeaderActionsProps {
  readonly onSearch: (words: string) => void;
  /** Opens the invite; undefined for a reader who may not invite, who is not offered it. */
  readonly onInvite: (() => void) | undefined;
}

function HeaderActions({ onSearch, onInvite }: HeaderActionsProps) {
  return (
    <>
      <SearchField
        label="Name or email"
        onSearch={onSearch}
        className="w-full md:w-56 xl:w-80"
        testID="staff-users-search"
      />
      {onInvite ? (
        <Button icon="plus" onPress={onInvite} testID="invite-staff-open">
          Invite someone
        </Button>
      ) : null}
    </>
  );
}

/**
 * The team (Admin-People, TW-90): everyone with a staff account, what they do, when they were last here
 * and whether they sign in with a code; then whoever has not taken up their invite, and what to do when
 * someone leaves. Only a Super Admin invites and changes people, so only they are offered it. The
 * invite sheet stands above the table and the phone's rows, so a draft survives a turned tablet.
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
      title={peopleTitle(users.data)}
      subtitle="Your team, and what each of them can open"
      testID="staff-users-header"
      actions={
        <HeaderActions
          onSearch={setWords}
          onInvite={access.can("admin.staff_users.create") ? () => setInviteOpen(true) : undefined}
        />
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
