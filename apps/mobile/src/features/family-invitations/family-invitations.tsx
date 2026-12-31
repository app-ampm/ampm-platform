import type { ReactNode } from "react";
import { View } from "react-native";

import { useClientInvitation, useClientInvitations } from "@ampm/api-client";
import type { ClientInvitationDetail, ClientInvitationItem } from "@ampm/core";
import { EmptyState, Skeleton, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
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

interface WholeProps {
  readonly projectId: string;
  readonly invitation: ClientInvitationDetail;
  /** Every one of them, under the answer. */
  readonly all: ReactNode;
}

/** One of them whole, to read and answer where it stands. */
function WholeInvitation({ projectId, invitation, all }: WholeProps) {
  const { version, choose } = useChosenVersion(invitation);
  if (!version) return all;
  return (
    <PageColumns
      look="close"
      main={
        <InvitationShown
          key={version.id}
          invitation={invitation}
          version={version}
          onChoose={choose}
        />
      }
      side={
        <>
          <InvitationStanding {...{ projectId, invitation, version }} />
          {all}
        </>
      }
    />
  );
}

interface AllProps {
  readonly projectId: string;
  readonly items: readonly ClientInvitationItem[];
  /** The one that waits for them longest. */
  readonly first: ClientInvitationItem;
}

function AllInvitations({ projectId, items, first }: AllProps) {
  const { data, isError, error, refetch } = useClientInvitation({
    projectId,
    invitationId: first.id,
  });
  const all = <WhenTheyGoOut projectId={projectId} invitations={items} />;
  if (data) return <WholeInvitation {...{ projectId, all }} invitation={data} />;
  return (
    <View className="gap-9">
      {isError ? (
        <OwnWeddingError error={error} onRetry={() => void refetch()} />
      ) : (
        <InvitationsLoading />
      )}
      {all}
    </View>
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
      <EmptyState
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
