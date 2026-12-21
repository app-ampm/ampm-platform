import { View } from "react-native";
import { useRouter } from "expo-router";

import { useReinviteStaffUser } from "@ampm/api-client";
import { formatShortDay, type StaffUserView } from "@ampm/core";
import { Avatar, Button, Row, Stack, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { inviteToast, waitingTitle } from "./admin.format";

interface InvitedPersonProps {
  readonly user: StaffUserView;
  readonly now: Date;
}

/** When we asked them, or that the email never reached them. */
function InviteState({ user, now }: InvitedPersonProps) {
  if (user.inviteFailed) {
    return (
      <Text tone="danger" weight="semibold" className="text-md">
        {`The invite to ${user.email} didn’t arrive. Check the address, then send it again.`}
      </Text>
    );
  }
  return (
    <Text tone="muted" className="text-md">
      {`Invited ${formatShortDay(user.createdAt, now)}, hasn’t signed in yet`}
    </Text>
  );
}

/** Opens their page, and sends the invite again. */
function useInvitedPerson(user: StaffUserView) {
  const router = useRouter();
  const toast = useToast();
  const reinvite = useReinviteStaffUser(user.id);
  return {
    sending: reinvite.isPending,
    openPerson: (): void =>
      router.push({ pathname: "/admin/users/[userId]", params: { userId: user.id } }),
    sendAgain: (): void =>
      reinvite.mutate(undefined, {
        onSuccess: (sent) => toast.show(inviteToast(sent)),
        onError: () => toast.show({ title: "We couldn’t send the invite", tone: "danger" }),
      }),
  };
}

/** Someone invited who has not signed in: where that stands, and the two things to do about it. */
function InvitedPerson({ user, now }: InvitedPersonProps) {
  const { sending, openPerson, sendAgain } = useInvitedPerson(user);
  return (
    <Stack gap={3} testID={`invited-${user.id}`}>
      <Row gap={3}>
        <Avatar name={user.name} tone="highlight" />
        <View className="min-w-0 flex-1">
          <Text weight="extrabold">{user.name}</Text>
          <InviteState user={user} now={now} />
        </View>
      </Row>
      <Row gap={2} wrap>
        <Button
          variant="secondary"
          size="sm"
          loading={sending}
          onPress={sendAgain}
          testID={`invited-resend-${user.id}`}
        >
          Send the invite again
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onPress={openPerson}
          testID={`invited-role-${user.id}`}
        >
          {user.inviteFailed ? "Correct their email" : "Change their role"}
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
