import { useRouter } from "expo-router";
import { useState } from "react";

import { useInvitations, useMe } from "@ampm/api-client";
import type { InvitationListItem, WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState, Grid, SectionError, Skeleton, Stack } from "@ampm/ui";

import { sendInvitationHref } from "@/features/guest-messages/guest-messages.format";
import { isSendable } from "@/features/guest-messages/next-batch";
import { RemindersPanel } from "@/features/guest-messages/reminders-panel";
import { SentSoFar } from "@/features/guest-messages/sent-so-far";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { OnHoldNote } from "@/features/shown-versions/on-hold-note";
import { PartHeading } from "@/features/shown-versions/part-heading";
import { PutAwayFold } from "@/features/shown-versions/put-away-fold";
import { weddingInvitationHref } from "@/features/weddings/weddings.format";

import { InvitationCard } from "./invitation-card";
import { InvitationSheet } from "./invitation-sheet";
import { invitationsStanding } from "./invitations.format";
import { useInvitationPermissions } from "./use-invitation-permissions";

const ADD = "Add an invitation";

export interface WeddingInvitationsProps {
  readonly wedding: WeddingProjectStaffView;
}

interface CardsProps {
  readonly projectId: string;
  readonly invitations: readonly InvitationListItem[];
}

const Cards = ({ projectId, invitations }: CardsProps) => (
  <Grid columns={{ base: 1, md: 2, xl: 3 }} gap={3.5}>
    {invitations.map((invitation) => (
      <InvitationCard key={invitation.id} projectId={projectId} invitation={invitation} />
    ))}
  </Grid>
);

const NoInvitations = ({ onAdd }: { readonly onAdd: (() => void) | undefined }) => (
  <EmptyState
    title="No invitations yet"
    description={
      onAdd
        ? "Add the save the date first, then the invitation. The family sees nothing until you share it."
        : "They show here once somebody adds one."
    }
    action={onAdd ? { label: ADD, variant: "primary", onPress: onAdd } : undefined}
    testID="invitations-none"
  />
);

const InvitationsLoading = () => (
  <Stack gap={4.5} testID="invitations-loading">
    <Skeleton className="h-16 w-3/5 rounded-xl" />
    <Skeleton className="h-96 w-full rounded-3xl" />
  </Stack>
);

function InvitationsBody({ projectId, invitations }: CardsProps) {
  const inUse = invitations.filter(({ status }) => status !== "closed");
  const away = invitations.filter(({ status }) => status === "closed");
  return (
    <>
      {inUse.length > 0 ? <Cards projectId={projectId} invitations={inUse} /> : null}
      <PutAwayFold count={away.length}>
        <Cards projectId={projectId} invitations={away} />
      </PutAwayFold>
    </>
  );
}

interface HeadingProps {
  readonly wedding: WeddingProjectStaffView;
  readonly items: readonly InvitationListItem[];
  readonly onAdd: (() => void) | undefined;
}

/**
 * Over the invitations: what can be done next, in gold. That is sending, once the family said yes to one and this is
 * somebody who sends; adding another stands quieter beside it then.
 */
function InvitationsHeading({ wedding, items, onAdd }: HeadingProps) {
  const router = useRouter();
  const { messages } = useGuestPermissions();
  const canSend = messages.canSend && wedding.status !== "closed" && items.some(isSendable);
  if (items.length === 0) return <PartHeading title="Invitations" />;
  const standing = invitationsStanding(items);
  const add = onAdd ? { label: ADD, onPress: onAdd, testID: "invitation-add" } : undefined;
  if (!canSend) return <PartHeading title="Invitations" standing={standing} add={add} />;
  return (
    <PartHeading
      title="Invitations"
      standing={standing}
      beside={
        add ? (
          <Button variant="secondary" icon="plus" onPress={add.onPress} testID={add.testID}>
            {add.label}
          </Button>
        ) : null
      }
      add={{
        label: "Send the next batch",
        icon: "send",
        onPress: () => router.push(sendInvitationHref(wedding.id)),
        testID: "invitations-send",
      }}
    />
  );
}

function OpenInvitations({ wedding }: WeddingInvitationsProps) {
  const { canAdd } = useInvitationPermissions(wedding);
  const [isAdding, setAdding] = useState(false);
  const router = useRouter();
  const { data, isError, error, refetch } = useInvitations(wedding.id);
  if (!data) {
    if (!isError) return <InvitationsLoading />;
    return <SectionError title="Invitations" error={error} onRetry={() => void refetch()} />;
  }
  const { items } = data;
  const hasSome = items.length > 0;
  const onAdd = canAdd ? () => setAdding(true) : undefined;
  return (
    <Stack gap={4.5} testID="wedding-invitations">
      <InvitationsHeading wedding={wedding} items={items} onAdd={onAdd} />
      {canAdd ? <OnHoldNote wedding={wedding} what="invitations" /> : null}
      {hasSome ? (
        <InvitationsBody projectId={wedding.id} invitations={items} />
      ) : (
        <NoInvitations onAdd={onAdd} />
      )}
      {hasSome ? <SentSoFar projectId={wedding.id} /> : null}
      {hasSome ? <RemindersPanel projectId={wedding.id} invitations={items} /> : null}
      {canAdd ? (
        <InvitationSheet
          wedding={wedding}
          invitation={null}
          isOpen={isAdding}
          onClose={() => setAdding(false)}
          onAdded={(invitationId) => router.push(weddingInvitationHref(wedding.id, invitationId))}
        />
      ) : null}
    </Stack>
  );
}

/**
 * TW-41, what a wedding's guests will be sent (Admin-Invitations, D-338): a card for each, those with the family first,
 * with its pictures and where its version stands, and under them what went to the guests so far (D-373) and the reminders
 * that go by themselves (D-375). The family sees one from the day a version of it is shared.
 *
 *   <WeddingInvitations wedding={wedding} />
 */
export function WeddingInvitations({ wedding }: WeddingInvitationsProps) {
  const { canOpen } = useInvitationPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <InvitationsLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="Invitations aren’t part of your role" />;
  return <OpenInvitations wedding={wedding} />;
}
