import { useState } from "react";

import type { InvitationDetail, InvitationVersion, WeddingProjectStaffView } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { DesignCover } from "@/features/designs/design-cover";
import { isSendable } from "@/features/guest-messages/next-batch";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { lookOf } from "@/features/invitations/invitation-look";
import { VersionPictures } from "@/features/shown-versions/version-pictures";
import { versionStands } from "@/features/wedding-designs/designs.format";

import { InvitationFacts } from "./invitation-facts";
import { GuestWords, VersionChips } from "./invitation-words";
import { nextStep, type InvitationAsking } from "./next-step";
import { NextStepCard } from "./next-step-card";
import type { InvitationRights } from "./use-invitation-permissions";
import { useInvitationPictureWrites } from "./use-invitation-writes";
import { VersionNote } from "./version-note";

export interface InvitationVersionProps {
  readonly wedding: WeddingProjectStaffView;
  readonly invitation: InvitationDetail;
  /** Null while nobody has written it. */
  readonly version: InvitationVersion | null;
  readonly rights: InvitationRights;
  readonly onChoose: (versionId: string) => void;
  readonly onAsk: (asking: InvitationAsking) => void;
}

/** The pictures and the words take the wider part, as a design's do (ADesignTeam). */
const RATIO = 1.7;

/** Whether the reader may send it to the guests, and it may go: the family said yes to it, and AMPM sends its way. */
function useCanSend({ wedding, invitation }: InvitationVersionProps): boolean {
  const { messages } = useGuestPermissions();
  return messages.canSend && wedding.status !== "closed" && isSendable(invitation);
}

/** What the family answered to the version, in their own words where they gave any. */
function FamilySaid({ version }: { readonly version: InvitationVersion }) {
  const { answer } = version;
  if (!answer) return null;
  return (
    <Panel title="What the family said" testID="invitation-answer">
      {answer.comment ? (
        <Text weight="semibold" tone="primary">
          {`“${answer.comment}”`}
        </Text>
      ) : null}
      <Text className="text-md">{`${versionStands(version, new Date())}.`}</Text>
    </Panel>
  );
}

/** What the family said, what comes next, what the invitation is, and whether this version can still change. */
function Beside(props: InvitationVersionProps) {
  const { wedding, invitation, version, rights, onAsk } = props;
  const canSend = useCanSend(props);
  const step = nextStep({ invitation, version, rights, canSend });
  return (
    <>
      {version ? <FamilySaid version={version} /> : null}
      {step ? (
        <NextStepCard {...{ step, invitation, version, onAsk }} projectId={wedding.id} />
      ) : null}
      <InvitationFacts
        {...{ wedding, invitation, rights, canSend, onAsk }}
        isSentThere={step === "send"}
      />
      {version ? <VersionNote {...{ version, rights, onAsk }} /> : null}
    </>
  );
}

/** An invitation nobody has written: its name where its picture will be, and the way to begin. */
function NotStarted(props: InvitationVersionProps) {
  return (
    <PageColumns
      look="close"
      ratio={RATIO}
      main={
        <>
          <DesignCover
            design={lookOf(props.invitation)}
            url={null}
            className="h-56 w-full rounded-md md:h-72 lg:h-96"
          />
          {props.rights.canStart ? null : <Text tone="muted">Nobody has written it yet.</Text>}
        </>
      }
      side={<Beside {...props} />}
      testID="invitation"
    />
  );
}

type StartedProps = InvitationVersionProps & { readonly version: InvitationVersion };

/** One version: made afresh for another, whose pictures and words are its own. */
function Started(props: StartedProps) {
  const { wedding, invitation, version, rights, onChoose, onAsk } = props;
  const [shownId, show] = useState<string | null>(null);
  const picture = version.pictures.find(({ id }) => id === shownId) ?? version.pictures[0];
  const of = { projectId: wedding.id, invitationId: invitation.id, versionId: version.id };
  const writes = useInvitationPictureWrites(of);
  const isAsked = nextStep({ invitation, version, rights, canSend: false }) === "write";
  const canWrite = version.status === "draft" && rights.canEdit && !isAsked;
  return (
    <PageColumns
      look="close"
      ratio={RATIO}
      main={
        <>
          <Stack gap={5}>
            <VersionChips {...{ invitation, version, onChoose }} />
            <VersionPictures
              {...{ look: lookOf(invitation), version, rights, writes, picture }}
              example="e.g. The front of the card"
              onShow={show}
            />
          </Stack>
          <GuestWords version={version} onWrite={canWrite ? () => onAsk("words") : undefined} />
        </>
      }
      side={<Beside {...props} />}
      testID="invitation"
    />
  );
}

/**
 * The version of an invitation that is looked at, as a design's stands (ADesignTeam): its pictures and what the guests
 * of each side would read, and beside them what the family said, what comes next and what the invitation is.
 *
 *   <InvitationVersionParts {...{ wedding, invitation, version, rights }} onChoose={setChosen} onAsk={setAsking} />
 */
export function InvitationVersionParts(props: InvitationVersionProps) {
  const { version } = props;
  return version ? (
    <Started key={version.id} {...props} version={version} />
  ) : (
    <NotStarted {...props} />
  );
}
