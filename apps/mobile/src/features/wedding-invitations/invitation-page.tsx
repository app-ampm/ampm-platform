import { useState } from "react";

import { useShareInvitationVersion } from "@ampm/api-client";
import type { InvitationDetail, InvitationVersion, WeddingProjectStaffView } from "@ampm/core";
import { currentVersionOf } from "@ampm/policy";
import { Callout, Columns, Stack } from "@ampm/ui";

import { SentSoFar } from "@/features/guest-messages/sent-so-far";
import { ShareVersionSheet } from "@/features/shown-versions/share-version-sheet";
import { VersionMoveSheet } from "@/features/shown-versions/version-move-sheet";
import { isVersionMove } from "@/features/shown-versions/version-moves";
import { draftOf } from "@/features/shown-versions/version.format";
import { weddingInvitationsHref } from "@/features/weddings/weddings.format";

import type { InvitationAsking } from "./invitation-buttons";
import { InvitationFacts, InvitationSending, PutAwayNote } from "./invitation-facts";
import { InvitationPanel } from "./invitation-panel";
import { InvitationSheet } from "./invitation-sheet";
import { asksFor, INVITATION_NOUN, shareBlocker } from "./invitations.format";
import { useInvitationPermissions } from "./use-invitation-permissions";
import { useInvitationMoves } from "./use-invitation-writes";
import { WordsSheet } from "./words-sheet";

export interface InvitationPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly invitation: InvitationDetail;
}

interface SheetsProps extends InvitationPageProps {
  readonly version: InvitationVersion | null;
  readonly asking: InvitationAsking | null;
  readonly onClose: () => void;
  readonly onStarted: (versionId: string) => void;
}

type ShareProps = Pick<SheetsProps, "wedding" | "invitation" | "asking" | "onClose"> & {
  readonly draft: InvitationVersion;
};

/** Shows the draft to the family: made only while there is one. */
function ShareSheet({ wedding, invitation, draft, asking, onClose }: ShareProps) {
  const of = { projectId: wedding.id, invitationId: invitation.id, versionId: draft.id };
  return (
    <ShareVersionSheet
      record={invitation}
      draft={draft}
      asks={asksFor(draft)}
      blocker={shareBlocker(draft)}
      share={useShareInvitationVersion(of)}
      isOpen={asking === "share"}
      onClose={onClose}
    />
  );
}

/** What the page's buttons open over it, one at a time. */
function InvitationSheets(props: SheetsProps) {
  const { wedding, invitation, version, asking, onClose, onStarted } = props;
  const projectId = wedding.id;
  const draft = draftOf(invitation);
  const of = { projectId, invitationId: invitation.id, versionId: version?.id ?? "" };
  return (
    <>
      <InvitationSheet {...{ wedding, invitation, onClose }} isOpen={asking === "edit"} />
      <WordsSheet
        {...{ projectId, invitation, onClose, onStarted }}
        version={asking === "words" ? (draft ?? null) : null}
        isOpen={asking === "start" || asking === "words"}
      />
      {draft ? <ShareSheet {...{ wedding, invitation, draft, asking, onClose }} /> : null}
      <VersionMoveSheet
        {...{ version, onClose }}
        record={invitation}
        noun={INVITATION_NOUN}
        move={isVersionMove(asking) ? asking : null}
        writes={useInvitationMoves(of)}
        home={weddingInvitationsHref(projectId)}
      />
    </>
  );
}

/**
 * One invitation of a wedding (Admin-Invitations): the version it stands at until another is chosen, and what it is.
 *
 *   <InvitationPage wedding={wedding} invitation={invitation} />
 */
export function InvitationPage({ wedding, invitation }: InvitationPageProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [asking, setAsking] = useState<InvitationAsking | null>(null);
  const rights = useInvitationPermissions(wedding).rightsOn(invitation);
  const { versions } = invitation;
  const version = versions.find(({ id }) => id === chosenId) ?? currentVersionOf(versions);
  const projectId = wedding.id;
  const panel = { projectId, invitation, version, rights, onAsk: setAsking };
  return (
    <Stack gap={4.5}>
      {invitation.status === "closed" ? (
        <PutAwayNote {...{ projectId, invitation }} canBringBack={rights.canBringBack} />
      ) : null}
      {wedding.status === "on_hold" && rights.canTakeBack ? (
        <Callout kind="info" title="The wedding is on hold">
          Nothing goes to the family, and they answer nothing, until it goes on.
        </Callout>
      ) : null}
      <InvitationPanel {...panel} onChoose={setChosenId} />
      <Columns ratios={[1, 1]} gap={4.5} align="start">
        <InvitationFacts {...{ wedding, invitation, rights }} onAsk={setAsking} />
        <InvitationSending wedding={wedding} invitation={invitation} />
      </Columns>
      <SentSoFar projectId={projectId} invitationId={invitation.id} />
      <InvitationSheets
        {...{ wedding, invitation, version, asking }}
        onClose={() => setAsking(null)}
        onStarted={setChosenId}
      />
    </Stack>
  );
}
