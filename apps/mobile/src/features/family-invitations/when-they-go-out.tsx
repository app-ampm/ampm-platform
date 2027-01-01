import type { ClientInvitationItem } from "@ampm/core";
import { Icon, ListItem, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { aboutLine } from "@/features/invitations/invitation-look";
import { familyInvitationHref } from "@/features/own-weddings/own-wedding.format";
import { usePageLink } from "@/navigation/use-page-link";

import { invitationSpoken, whenWords } from "./family-invitations.format";

export interface WhenTheyGoOutProps {
  readonly projectId: string;
  readonly invitations: readonly ClientInvitationItem[];
}

/**
 * Every invitation in a row beside the first of them (AInvites): what it is, how it goes out, and that it waits for their
 * yes. A row opens its own page.
 *
 *   <WhenTheyGoOut projectId={wedding.id} invitations={items} />
 */
export function WhenTheyGoOut({ projectId, invitations }: WhenTheyGoOutProps) {
  const link = usePageLink();
  const readerId = useReaderId();
  return (
    <Panel title="When they go out" testID="invitations-when">
      <RowList>
        {invitations.map((invitation) => {
          const when = whenWords(invitation);
          return (
            <ListItem
              key={invitation.id}
              tone="plain"
              title={invitation.title}
              subtitle={aboutLine(invitation)}
              trailing={
                <Row gap={3} align="center">
                  <Text className="text-sm">{when}</Text>
                  <Icon name="arrow-right" size="sm" tone="accent" />
                </Row>
              }
              {...link(familyInvitationHref(projectId, invitation.id))}
              accessibilityLabel={`${invitationSpoken(invitation, readerId, new Date())}, ${when}`}
              testID={`invitation-when-${invitation.id}`}
            />
          );
        })}
      </RowList>
    </Panel>
  );
}
