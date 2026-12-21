import { View } from "react-native";
import { useRouter } from "expo-router";

import { useReinviteStaffUser } from "@ampm/api-client";
import { formatShortDay, type StaffUserView } from "@ampm/core";
import { Avatar, Button, Row, Stack, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { waitingTitle } from "./admin.format";

/** Someone invited who has not signed in: when we asked, and the two things to do about it. */
function InvitedPerson({ user, now }: { readonly user: StaffUserView; readonly now: Date }) {
  const router = useRouter();
  const toast = useToast();
  const reinvite = useReinviteStaffUser(user.id);
  const sendAgain = (): void =>
    reinvite.mutate(undefined, {
      onSuccess: () => toast.show({ title: `Invite sent to ${user.email}`, tone: "success" }),
      onError: () => toast.show({ title: "We couldn’t send the invite", tone: "danger" }),
    });
  return (
    <Stack gap={3} testID={`invited-${user.id}`}>
      <Row gap={3}>
        <Avatar name={user.name} tone="highlight" />
        <View className="min-w-0 flex-1">
          <Text weight="extrabold">{user.name}</Text>
          <Text tone="muted" className="text-md">
            {`Invited ${formatShortDay(user.createdAt, now)}, hasn’t signed in yet`}
          </Text>
        </View>
      </Row>
      <Row gap={2} wrap>
        <Button
          variant="secondary"
          size="sm"
          loading={reinvite.isPending}
          onPress={sendAgain}
          testID={`invited-resend-${user.id}`}
        >
          Send the invite again
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onPress={() =>
            router.push({ pathname: "/admin/users/[userId]", params: { userId: user.id } })
          }
          testID={`invited-role-${user.id}`}
        >
          Change their role
        </Button>
      </Row>
    </Stack>
  );
}

export interface StaffInvitesPanelProps {
  /** The people invited who have not signed in yet. */
  readonly invited: readonly StaffUserView[];
}

/**
 * Whoever we are still waiting for (Admin-People): send the invite again, or change what they will be
 * able to open before they arrive.
 *
 *   <StaffInvitesPanel invited={people.filter((person) => person.status === "invited")} />
 */
export function StaffInvitesPanel({ invited }: StaffInvitesPanelProps) {
  const now = new Date();
  return (
    <Panel title={waitingTitle(invited.length)} testID="staff-invites">
      <Stack gap={5}>
        {invited.map((user) => (
          <InvitedPerson key={user.id} user={user} now={now} />
        ))}
      </Stack>
    </Panel>
  );
}
