import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { useInvitations, useMe } from "@ampm/api-client";
import type { InvitationListItem, WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState, Grid, SectionError, Skeleton } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { sendInvitationHref } from "@/features/guest-messages/guest-messages.format";
import { isSendable } from "@/features/guest-messages/next-batch";
import { RemindersPanel } from "@/features/guest-messages/reminders-panel";
import { SentSoFar } from "@/features/guest-messages/sent-so-far";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { OnHoldNote } from "@/features/shown-versions/on-hold-note";
import { PutAwayFold } from "@/features/shown-versions/put-away-fold";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingDays, weddingInvitationHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { InvitationCard } from "./invitation-card";
import { InvitationSheet } from "./invitation-sheet";
import { invitationsStanding } from "./invitations.format";
import { useInvitationPermissions } from "./use-invitation-permissions";

const ADD = "Add an invitation";

/** Two beside each other from a tablet up, as a wedding's functions stand (AFuncsTeam). */
const TWO = { base: 1, md: 2, lg: 2 } as const;

export interface WeddingInvitationsProps {
  readonly wedding: WeddingProjectStaffView;
}

interface CardsProps {
  readonly projectId: string;
  readonly invitations: readonly InvitationListItem[];
}

const Cards = ({ projectId, invitations }: CardsProps) => (
  <Grid columns={TWO} gap={4}>
    {invitations.map((invitation) => (
      <InvitationCard key={invitation.id} projectId={projectId} invitation={invitation} />
    ))}
  </Grid>
);

const NoInvitations = ({ onAdd }: { readonly onAdd: (() => void) | undefined }) => (
  <EmptyState
    icon="mail"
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
  <Grid columns={TWO} gap={4} testID="invitations-loading">
    <Skeleton className="h-96 w-full rounded-md" />
    <Skeleton className="h-96 w-full rounded-md" />
  </Grid>
);

/** Those in use, those put away under them, and what went to the guests of them with the reminders beside it. */
function InvitationsBody({ projectId, invitations }: CardsProps) {
  const { messages } = useGuestPermissions();
  const inUse = invitations.filter(({ status }) => status !== "closed");
  const away = invitations.filter(({ status }) => status === "closed");
  return (
    <View className="gap-9 lg:gap-12" testID="wedding-invitations">
      <View className="gap-6">
        {inUse.length > 0 ? <Cards projectId={projectId} invitations={inUse} /> : null}
        <PutAwayFold count={away.length}>
          <Cards projectId={projectId} invitations={away} />
        </PutAwayFold>
      </View>
      {messages.canRead ? (
        <PageColumns
          look="close"
          main={<SentSoFar projectId={projectId} />}
          side={<RemindersPanel projectId={projectId} invitations={invitations} />}
        />
      ) : null}
    </View>
  );
}

interface ActionsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly items: readonly InvitationListItem[];
  readonly onAdd: (() => void) | undefined;
}

/**
 * What can be done next, in gold: sending, once the family said yes to one and this is somebody who sends; adding
 * another stands quieter beside it then.
 */
function Actions({ wedding, items, onAdd }: ActionsProps) {
  const link = usePageLink();
  const { messages } = useGuestPermissions();
  const canSend = messages.canSend && wedding.status !== "closed" && items.some(isSendable);
  return (
    <>
      {onAdd ? (
        <Button variant={canSend ? "secondary" : "primary"} onPress={onAdd} testID="invitation-add">
          {ADD}
        </Button>
      ) : null}
      {canSend ? (
        <Button {...link(sendInvitationHref(wedding.id))} testID="invitations-send">
          Send the next batch
        </Button>
      ) : null}
    </>
  );
}

interface AddProps extends WeddingInvitationsProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** The sheet for a new one, whose own page opens once it is there. */
function AddInvitation({ wedding, isOpen, onClose }: AddProps) {
  const router = useRouter();
  return (
    <InvitationSheet
      wedding={wedding}
      invitation={null}
      isOpen={isOpen}
      onClose={onClose}
      onAdded={(invitationId) => router.push(weddingInvitationHref(wedding.id, invitationId))}
    />
  );
}

function OpenInvitations({ wedding }: WeddingInvitationsProps) {
  const { canAdd } = useInvitationPermissions(wedding);
  const [isAdding, setAdding] = useState(false);
  const { data, isError, error, refetch } = useInvitations(wedding.id);
  const items = data?.items ?? [];
  const hasSome = items.length > 0;
  const onAdd = canAdd ? () => setAdding(true) : undefined;
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="invitations"
        line={hasSome ? `${weddingDays(wedding)}. ${invitationsStanding(items)}` : undefined}
        actions={hasSome ? <Actions {...{ wedding, items, onAdd }} /> : undefined}
      />
      {canAdd && data ? <OnHoldNote wedding={wedding} what="invitations" /> : null}
      {!data && !isError ? <InvitationsLoading /> : null}
      {!data && isError ? (
        <SectionError title="Invitations" error={error} onRetry={() => void refetch()} />
      ) : null}
      {data && !hasSome ? <NoInvitations onAdd={onAdd} /> : null}
      {hasSome ? <InvitationsBody projectId={wedding.id} invitations={items} /> : null}
      {canAdd ? (
        <AddInvitation wedding={wedding} isOpen={isAdding} onClose={() => setAdding(false)} />
      ) : null}
    </>
  );
}

/**
 * TW-41, what a wedding's guests will be sent (D-338): a panel for each, with its picture and where its version stands,
 * and under them what went to the guests so far (D-373) and the reminders that go by themselves (D-375). The family sees
 * one from the day a version of it is shared.
 *
 *   <WeddingInvitations wedding={wedding} />
 */
export function WeddingInvitations({ wedding }: WeddingInvitationsProps) {
  const { canOpen } = useInvitationPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (canOpen) return <OpenInvitations wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="invitations" />
      {isKnown ? (
        <EmptyState icon="lock" title="Invitations aren’t part of your role" />
      ) : (
        <InvitationsLoading />
      )}
    </>
  );
}
