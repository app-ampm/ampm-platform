import type { ClientInvitationItem } from "@ampm/core";
import { Card, ListItem, Stack, StatusChip, Text } from "@ampm/ui";

import { aboutLine } from "@/features/invitations/invitation-look";
import { familyInvitationHref } from "@/features/own-weddings/own-wedding.format";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { usePageLink } from "@/navigation/use-page-link";

import { invitationSpoken, whenChip } from "./family-invitations.format";

export interface WhenTheyGoOutProps {
  readonly projectId: string;
  readonly invitations: readonly ClientInvitationItem[];
}

/**
 * Every invitation in a line at a desk (Portal-Invites): what it is, how it goes out, and that it waits for their yes. A
 * line opens its own page.
 *
 *   <WhenTheyGoOut projectId={wedding.id} invitations={items} />
 */
export function WhenTheyGoOut({ projectId, invitations }: WhenTheyGoOutProps) {
  const link = usePageLink();
  const readerId = useReaderId();
  return (
    <Card className="gap-4 rounded-3xl p-6" testID="invitations-when">
      <Text variant="heading" accessibilityRole="header" className="text-2xl">
        When they go out
      </Text>
      <Stack gap={2.5}>
        {invitations.map((invitation) => (
          <ListItem
            key={invitation.id}
            title={invitation.title}
            subtitle={aboutLine(invitation)}
            trailing={<StatusChip {...whenChip(invitation)} />}
            showChevron
            {...link(familyInvitationHref(projectId, invitation.id))}
            accessibilityLabel={`${invitationSpoken(invitation, readerId, new Date())}, ${whenChip(invitation).label}`}
            testID={`invitation-when-${invitation.id}`}
          />
        ))}
      </Stack>
    </Card>
  );
}
