import { useMoveInvitation } from "@ampm/api-client";
import type { InvitationDetail, WeddingProjectStaffView } from "@ampm/core";
import { Button, Callout, Row, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { sendInvitationHref } from "@/features/guest-messages/guest-messages.format";
import { isSendable } from "@/features/guest-messages/next-batch";
import { channelsLine, typeName } from "@/features/invitations/invitation-look";
import { wasShown } from "@/features/shown-versions/version.format";
import { useDesignPermissions } from "@/features/wedding-designs/use-design-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { weddingDesignHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import type { InvitationAsking } from "./next-step";
import type { InvitationRights } from "./use-invitation-permissions";

export interface InvitationFactsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly invitation: InvitationDetail;
  readonly rights: InvitationRights;
  /** Whether the reader may send it to the guests, and it may go. */
  readonly canSend: boolean;
  /** Whether the page's ivory card sends it already. */
  readonly isSentThere: boolean;
  readonly onAsk: (asking: InvitationAsking) => void;
}

/** Put it away, or delete one the family never saw. */
function PlaceButtons({ invitation, rights, onAsk }: InvitationFactsProps) {
  const canDelete = rights.canDelete && !wasShown(invitation);
  if (!rights.canPutAway && !canDelete) return null;
  return (
    <Row gap={5} wrap>
      {rights.canPutAway ? (
        <Button variant="link" onPress={() => onAsk("put-away")} testID="invitation-put-away">
          Put it away
        </Button>
      ) : null}
      {canDelete ? (
        <Button variant="link" onPress={() => onAsk("delete")} testID="invitation-delete">
          Delete it
        </Button>
      ) : null}
    </Row>
  );
}

interface DesignLinkProps {
  readonly wedding: WeddingProjectStaffView;
  readonly design: InvitationDetail["design"];
}

/** The way to the design its cards are, for someone who may look at it. */
function DesignLink({ wedding, design }: DesignLinkProps) {
  const link = usePageLink();
  const { canOpen } = useDesignPermissions(wedding);
  if (!design || !canOpen) return null;
  return (
    <Button
      variant="link"
      size="sm"
      {...link(weddingDesignHref(wedding.id, design.id))}
      accessibilityLabel={`See the design ${design.title}`}
      testID="invitation-design-open"
    >
      See it
    </Button>
  );
}

const designLine = (design: InvitationDetail["design"]): string | undefined => {
  if (!design) return undefined;
  return design.isAgreed ? "The family said yes to it" : "The family hasn’t said yes to it yet";
};

/** Why an invitation can't go to the guests yet, or that it can: a yes sends nothing by itself (AC-09.7). */
function sendingWords(invitation: InvitationDetail, canSend: boolean): string {
  if (invitation.status !== "approved") return "It can go once the family says yes to it.";
  if (!isSendable(invitation)) {
    return "The family said yes to it. AMPM sends by WhatsApp and by email, so its cards go another way.";
  }
  const next = canSend ? "Choose who gets it, and when." : "The RSVP team sends it.";
  return `The family said yes to it. ${next}`;
}

/** Whether it can go to the guests, with the way to send it where the page's card doesn't (D-373). */
function Sending({ wedding, invitation, canSend }: InvitationFactsProps) {
  const link = usePageLink();
  return (
    <Stack gap={2}>
      <Text className="text-md" testID="invitation-sending">
        {sendingWords(invitation, canSend)}
      </Text>
      {canSend ? (
        <Button
          variant="link"
          {...link(sendInvitationHref(wedding.id, invitation.id))}
          className="self-start"
          testID="invitation-send"
        >
          Send it
        </Button>
      ) : null}
    </Stack>
  );
}

/** What an invitation is, how it goes out and which design it is, with the way to change that. */
export function InvitationFacts(props: InvitationFactsProps) {
  const { wedding, invitation, rights, isSentThere, onAsk } = props;
  const { type, channels, design } = invitation;
  return (
    <Panel
      title="The details"
      trailing={
        rights.canEdit ? (
          <Button variant="link" onPress={() => onAsk("edit")} testID="invitation-edit">
            Edit
          </Button>
        ) : undefined
      }
      testID="invitation-facts"
    >
      <FactRows
        isNarrow
        items={[
          { key: "kind", label: "What it is", value: typeName(type) },
          { key: "channels", label: "Goes out by", value: channelsLine(channels) },
          {
            key: "design",
            label: "Its design",
            value: design?.title ?? "None of them",
            detail: designLine(design),
            trailing: <DesignLink wedding={wedding} design={design} />,
          },
        ]}
      />
      {isSentThere || invitation.status === "closed" ? null : <Sending {...props} />}
      <PlaceButtons {...props} />
    </Panel>
  );
}

export interface PutAwayNoteProps {
  readonly projectId: string;
  readonly invitation: InvitationDetail;
  readonly canBringBack: boolean;
}

/** Over an invitation that was put away: what that means, and the way back. */
export function PutAwayNote({ projectId, invitation, canBringBack }: PutAwayNoteProps) {
  const move = useMoveInvitation({ projectId, invitationId: invitation.id });
  const change = useSheetChange(() => undefined);
  const bringBack = (): void => {
    if (move.isPending) return;
    change(move, "reopen", () => ({ title: `${invitation.title} is back`, tone: "success" }));
  };
  return (
    <Callout
      kind="info"
      title="This invitation is put away"
      action={canBringBack ? { label: "Bring it back", onPress: bringBack } : undefined}
      testID="invitation-put-away-note"
    >
      The family sees nothing of it, and nothing in it changes.
    </Callout>
  );
}
