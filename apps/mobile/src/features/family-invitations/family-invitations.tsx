import { useClientInvitation, useClientInvitations } from "@ampm/api-client";
import type { ClientInvitationItem } from "@ampm/core";
import { EmptyState, Grid, Skeleton, Stack } from "@ampm/ui";

import { useReaderId } from "@/features/approvals/use-reader-id";
import { aboutLine } from "@/features/invitations/invitation-look";
import { InvitationTile } from "@/features/invitations/invitation-tile";
import { OwnWeddingError } from "@/features/own-weddings/own-wedding-error";
import { familyInvitationHref } from "@/features/own-weddings/own-wedding.format";
import { cardChip, cardLine } from "@/features/shown-versions/shown-version.format";
import { useWindowClass } from "@/navigation/use-window-class";

import { DeskInvitation } from "./desk-invitation";
import { invitationSpoken } from "./family-invitations.format";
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
      <Skeleton className="h-72 w-full rounded-3xl" />
      <Skeleton className="h-48 w-full rounded-3xl" />
    </Stack>
  );
}

interface AllProps {
  readonly projectId: string;
  readonly items: readonly ClientInvitationItem[];
}

function PhoneInvitations({ projectId, items }: AllProps) {
  const readerId = useReaderId();
  const now = new Date();
  return (
    <Grid columns={{ base: 1, md: 2 }} gap={3.5} testID="family-invitations">
      {items.map((invitation) => (
        <InvitationTile
          key={invitation.id}
          title={invitation.title}
          picture={invitation.current.cover?.webUrl}
          about={aboutLine(invitation)}
          chip={cardChip(invitation, now)}
          line={cardLine(invitation, readerId, now)}
          href={familyInvitationHref(projectId, invitation.id)}
          spoken={invitationSpoken(invitation, readerId, now)}
          testID={`family-invitation-${invitation.id}`}
        />
      ))}
    </Grid>
  );
}

/** The one that waits for them longest, whole, to read and answer where it stands. */
function FirstInvitation({
  projectId,
  invitationId,
}: Record<"projectId" | "invitationId", string>) {
  const { data, isError, error, refetch } = useClientInvitation({ projectId, invitationId });
  if (data) return <DeskInvitation projectId={projectId} invitation={data} />;
  if (isError) return <OwnWeddingError error={error} onRetry={() => void refetch()} />;
  return <InvitationsLoading />;
}

function DeskInvitations({ projectId, items }: AllProps) {
  const [first] = items;
  if (!first) return null;
  return (
    <Stack gap={4.5} testID="family-invitations">
      <FirstInvitation key={first.id} projectId={projectId} invitationId={first.id} />
      <WhenTheyGoOut projectId={projectId} invitations={items} />
    </Stack>
  );
}

/**
 * What the family's guests will be sent (CP-30, D-338): on a phone a card for each they were shown, those that wait for
 * them first; at a desk the first of them whole, as Portal-Invites has it, then a line for each.
 *
 *   <FamilyInvitations projectId={wedding.id} />
 */
export function FamilyInvitations({ projectId }: { readonly projectId: string }) {
  const { isWide } = useWindowClass();
  const invitations = useClientInvitations(projectId);
  if (!invitations.data)
    return invitations.isError ? (
      <OwnWeddingError error={invitations.error} onRetry={() => void invitations.refetch()} />
    ) : (
      <InvitationsLoading />
    );
  const { items } = invitations.data;
  if (items.length === 0)
    return (
      <EmptyState
        title="Your invitations show here once we share the first"
        description="You read every word your guests will, for each side, say what to change, and say yes."
        testID="family-invitations-empty"
      />
    );
  const Layout = isWide ? DeskInvitations : PhoneInvitations;
  return <Layout projectId={projectId} items={items} />;
}
