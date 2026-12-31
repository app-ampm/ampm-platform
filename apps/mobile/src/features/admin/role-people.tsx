import { useStaffUsers } from "@ampm/api-client";
import type { RoleView, StaffUserView } from "@ampm/core";
import { ListItem, SectionError, Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { hasSignIn, lastHereLabel, userStatusLabel } from "./admin.format";

const TITLE = "Who has it";

/** When they were last here, or why they can't be; their email, for a reader who isn't told that. */
function standingOf(user: StaffUserView, now: Date): string {
  if (user.status !== "active") return userStatusLabel(user);
  return hasSignIn(user) ? `Last here: ${lastHereLabel(user.lastLoginAt, now)}` : user.email;
}

/**
 * The people with one role (ARole), each a way to their page.
 *
 *   <RolePeople role={role} />
 */
export function RolePeople({ role }: { readonly role: RoleView }) {
  const link = usePageLink();
  const people = useStaffUsers();
  if (people.isError) {
    return (
      <SectionError title={TITLE} error={people.error} onRetry={() => void people.refetch()} />
    );
  }
  const now = new Date();
  const having = people.data?.items.filter(({ roles }) => roles.includes(role.roleKey)) ?? [];
  return (
    <Panel title={TITLE} testID="role-people">
      {people.isPending ? <Skeleton className="h-28 w-full rounded-md" /> : null}
      {people.data && having.length === 0 ? <Text>Nobody has it now.</Text> : null}
      {having.length > 0 ? (
        <RowList>
          {having.map((user) => (
            <ListItem
              key={user.id}
              tone="plain"
              title={user.name}
              subtitle={standingOf(user, now)}
              showChevron
              {...link({ pathname: "/admin/users/[userId]", params: { userId: user.id } })}
              testID={`role-person-${user.id}`}
            />
          ))}
        </RowList>
      ) : null}
      {people.data?.nextCursor ? (
        <Text variant="bodySmall" tone="muted">
          {`Of the newest ${people.data.items.length} people.`}
        </Text>
      ) : null}
    </Panel>
  );
}
