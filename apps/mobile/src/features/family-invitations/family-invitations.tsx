import { View } from "react-native";

import { useClientInvitation, useClientInvitations } from "@ampm/api-client";
import type { ClientInvitationItem } from "@ampm/core";
import { Skeleton, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { NothingShared } from "@/features/own-weddings/nothing-shared";
import { OwnWeddingError } from "@/features/own-weddings/own-wedding-error";

import { InvitationShown } from "./invitation-shown";
import { InvitationStanding } from "./invitation-standing";
import { useChosenVersion } from "./use-shown-invitation";
import { WhenTheyGoOut } from "./when-they-go-out";

/** While the invitations are read, on the list and on one's own page. */
export function InvitationsLoading() {
  return (
    <Stack
      gap={4.5}
      testID="invitations-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your invitations"
    >
      <Skeleton className="h-72 w-full rounded-md" />
      <Skeleton className="h-48 w-full rounded-md" />
    </Stack>
  );
}

interface AllProps {
  readonly projectId: string;
  readonly items: readonly ClientInvitationItem[];
  /** The one that waits for them longest. */
  readonly first: ClientInvitationItem;
}

/**
 * The first of them whole, to read and answer where it stands, and beside it a row for each. The rows stand there while
 * it is still read, and stay as they are when it comes: a press on one must not be lost.
 */
function AllInvitations({ projectId, items, first }: AllProps) {
  const asked = useClientInvitation({ projectId, invitationId: first.id });
  const invitation = asked.data;
  const { version, choose } = useChosenVersion(invitation);
  const isShown = invitation !== undefined && version !== undefined;
  return (
    <PageColumns
      look="close"
      main={
        isShown ? (
          <InvitationShown key={version.id} {...{ invitation, version }} onChoose={choose} />
        ) : asked.isError ? (
          <OwnWeddingError error={asked.error} onRetry={() => void asked.refetch()} />
        ) : (
          <InvitationsLoading />
        )
      }
      side={
        <>
          {isShown ? <InvitationStanding {...{ projectId, invitation, version }} /> : null}
          <WhenTheyGoOut projectId={projectId} invitations={items} />
        </>
      }
    />
  );
}

/**
 * What the family's guests will be sent (CP-30, AInvites, D-338): the first of those that wait for them whole, with their
 * answer beside it, then a row for each.
 *
 *   <FamilyInvitations projectId={wedding.id} />
 */
export function FamilyInvitations({ projectId }: { readonly projectId: string }) {
  const invitations = useClientInvitations(projectId);
  if (!invitations.data)
    return invitations.isError ? (
      <OwnWeddingError error={invitations.error} onRetry={() => void invitations.refetch()} />
    ) : (
      <InvitationsLoading />
    );
  const { items } = invitations.data;
  const [first] = items;
  if (!first)
    return (
      <NothingShared
        projectId={projectId}
        what="invitations"
        title="Your invitations show here once we share the first"
        description="You read every word your guests will, for each side, say what to change, and say yes."
        testID="family-invitations-empty"
      />
    );
  return (
    <View testID="family-invitations">
      <AllInvitations key={first.id} projectId={projectId} items={items} first={first} />
    </View>
  );
}
