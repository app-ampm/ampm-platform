import { useMoveInvitation } from "@ampm/api-client";
import type { InvitationDetail, WeddingProjectStaffView } from "@ampm/core";
import { Button, Callout, Row, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { channelsLine, typeName } from "@/features/invitations/invitation-look";
import { wasShown } from "@/features/shown-versions/version.format";
import { useDesignPermissions } from "@/features/wedding-designs/use-design-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { weddingDesignHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import type { InvitationButtonsProps } from "./invitation-buttons";

type PlaceProps = Pick<InvitationButtonsProps, "invitation" | "rights" | "onAsk">;

/** Put it away, or delete one the family never saw. */
function PlaceButtons({ invitation, rights, onAsk }: PlaceProps) {
  const canDelete = rights.canDelete && !wasShown(invitation);
  if (!rights.canPutAway && !canDelete) return null;
  return (
    <Row gap={2} wrap>
      {rights.canPutAway ? (
        <Button
          variant="secondary"
          size="sm"
          onPress={() => onAsk("put-away")}
          testID="invitation-put-away"
        >
          Put it away
        </Button>
      ) : null}
      {canDelete ? (
        <Button
          variant="ghost"
          size="sm"
          onPress={() => onAsk("delete")}
          testID="invitation-delete"
        >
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

export interface InvitationFactsProps extends PlaceProps {
  readonly wedding: WeddingProjectStaffView;
}

/** What an invitation is, how it goes out and which design it is, with the way to change that. */
export function InvitationFacts({ wedding, invitation, rights, onAsk }: InvitationFactsProps) {
  const { type, channels, design } = invitation;
  const edit = (
    <Button
      variant="secondary"
      size="sm"
      icon="edit"
      onPress={() => onAsk("edit")}
      testID="invitation-edit"
    >
      Edit
    </Button>
  );
  return (
    <Panel
      title="The details"
      trailing={rights.canEdit ? edit : undefined}
      testID="invitation-facts"
    >
      <FactRows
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
      <PlaceButtons {...{ invitation, rights, onAsk }} />
    </Panel>
  );
}

/** That a yes sends nothing: sending comes with the guests, later (AC-09.7). */
export const NotSent = () => (
  <Panel title="Nothing goes to the guests yet" tone="night" testID="invitation-not-sent">
    <Text>
      The family’s yes settles the words and the pictures. It sends nothing: the guest list and the
      sending come later.
    </Text>
  </Panel>
);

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
