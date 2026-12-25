import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";

import { useInvitations, useMe } from "@ampm/api-client";
import type { InvitationListItem, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, QueryErrorState, Select, Stack, Text } from "@ampm/ui";

import { GUESTS_OFF } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { typeName } from "@/features/invitations/invitation-look";
import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { weddingInvitationsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { NOT_THEIRS_TO_SEND, sentBatchHref } from "./guest-messages.format";
import { isSendable } from "./next-batch";
import { NextBatchPanel } from "./next-batch-panel";

const SIGN_IN = "Sign in to send this";
const NOT_FOUND = {
  title: "We couldn’t find this wedding",
  description: "It may be somebody else’s to look after.",
};

interface WhichProps {
  readonly sendable: readonly InvitationListItem[];
  readonly chosen: InvitationListItem;
  readonly onChange: (id: string) => void;
}

/** Which one goes, when there are several; its name when it is the only one. */
function Which({ sendable, chosen, onChange }: WhichProps) {
  if (sendable.length < 2) return <Text tone="muted">{chosen.title}</Text>;
  return (
    <Select
      label="What"
      value={chosen.id}
      options={sendable.map(({ id, title, type }) => ({
        value: id,
        label: title,
        description: typeName(type),
      }))}
      onChange={onChange}
      testID="send-which"
    />
  );
}

interface PickProps {
  readonly projectId: string;
  readonly sendable: readonly InvitationListItem[];
  readonly opensAt: string | undefined;
}

/** One of those the family said yes to, and its form. */
function PickAndSend({ projectId, sendable, opensAt }: PickProps) {
  const router = useRouter();
  const [chosenId, setChosenId] = useState(opensAt);
  const chosen = sendable.find(({ id }) => id === chosenId) ?? sendable[0];
  if (!chosen) {
    return (
      <EmptyState
        icon="send"
        title="Nothing is ready to go"
        description="An invitation can be sent once the family says yes to it, by WhatsApp or by email."
        testID="send-none"
      />
    );
  }
  return (
    <Stack gap={4.5}>
      <Text variant="title" accessibilityRole="header">
        Send to the guests
      </Text>
      <Which sendable={sendable} chosen={chosen} onChange={setChosenId} />
      <NextBatchPanel
        key={chosen.id}
        projectId={projectId}
        invitation={chosen}
        onSent={(batch) => router.replace(sentBatchHref(projectId, batch.id))}
      />
    </Stack>
  );
}

interface BodyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly invitationId: string | undefined;
}

function SendBody({ wedding, invitationId }: BodyProps) {
  const { isOff, messages } = useGuestPermissions();
  const isKnown = useMe().data !== undefined;
  const invitations = useInvitations(wedding.id, { enabled: messages.canSend });
  const goToSignIn = useGoToSignIn();
  if (isKnown && !messages.canSend) {
    return <EmptyState {...(isOff ? GUESTS_OFF : NOT_THEIRS_TO_SEND)} testID="send-not-theirs" />;
  }
  if (invitations.data) {
    const sendable = invitations.data.items.filter(isSendable);
    return <PickAndSend projectId={wedding.id} sendable={sendable} opensAt={invitationId} />;
  }
  if (!invitations.isError) return <PartLoading testID="send-loading" />;
  return (
    <QueryErrorState
      error={invitations.error}
      onRetry={() => void invitations.refetch()}
      onSignIn={goToSignIn}
      signIn={{ title: SIGN_IN }}
      notFound={NOT_FOUND}
    />
  );
}

export interface SendInvitationScreenProps {
  readonly projectId: string;
  /** The one the address names; else the page opens on the first that is ready. */
  readonly invitationId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * Sending an invitation the family said yes to (TW-41, Admin-Invitations, D-373): which one, to whom, how and when, with
 * what it would do before anybody is written to.
 *
 *   <SendInvitationScreen projectId={projectId} invitationId={invitation} tabBar={<AppTabBar />} />
 */
export function SendInvitationScreen({
  projectId,
  invitationId,
  tabBar,
}: SendInvitationScreenProps) {
  return (
    <WeddingPartScreen
      projectId={projectId}
      section="invitations"
      title="Send to the guests"
      home={weddingInvitationsHref(projectId)}
      backLabel="Back to the invitations"
      signIn={SIGN_IN}
      notFound={NOT_FOUND}
      tabBar={tabBar}
      testID="send-invitation"
    >
      {(wedding) => <SendBody wedding={wedding} invitationId={invitationId} />}
    </WeddingPartScreen>
  );
}
