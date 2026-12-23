import type { ClientInvitationDetail, ClientInvitationVersion } from "@ampm/core";
import { Row, StatusChip, Text } from "@ampm/ui";

import { DesignCover } from "@/features/designs/design-cover";
import { lookOf } from "@/features/invitations/invitation-look";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { SettledCard } from "@/features/shown-versions/settled-card";
import { EARLIER, isNewest, standingChip } from "@/features/shown-versions/shown-version.format";
import { TheirAnswer } from "@/features/shown-versions/their-answer";
import { VersionChoice } from "@/features/shown-versions/version-choice";

import { NOT_SENT } from "./family-invitations.format";
import { InvitationAnswers } from "./invitation-answers";

export interface InvitationPartsProps {
  readonly projectId: string;
  readonly invitation: ClientInvitationDetail;
  /** The one on the page: the newest they were shown, or one before it. */
  readonly version: ClientInvitationVersion;
}

/** Where the version stands: the day to answer by while it waits for them. */
export function StandingChip({ invitation, version }: InvitationPartsProps) {
  const { standing, approval } = invitation;
  const placed = { standing, version, answerBy: approval?.answerBy };
  const chip = isNewest(invitation, version) ? standingChip(placed, new Date()) : EARLIER;
  return <StatusChip {...chip} testID="invitation-standing" />;
}

/** What it is called with where it stands, on a line that wraps. */
export const TitleRow = (props: InvitationPartsProps) => (
  <Row gap={3} align="start" justify="between" wrap>
    <Text variant="title" accessibilityRole="header" className="min-w-36 flex-1">
      {props.invitation.title}
    </Text>
    <StandingChip {...props} />
  </Row>
);

/** What they said of it, or the answer that is asked of them, which goes when they have given it. */
export function Answered({ projectId, invitation, version }: InvitationPartsProps) {
  const stop = useWeddingStops()(projectId);
  const { approval, standing, type } = invitation;
  const isNow = isNewest(invitation, version);
  if (isNow && standing === "approved")
    return <SettledCard approval={approval} version={version} note={NOT_SENT} />;
  if (!isNow || standing !== "waiting") return <TheirAnswer version={version} />;
  if (stop || !approval) return null;
  return (
    <>
      <Text testID="invitation-check">
        {version.words.length > 1
          ? "Check every name on both sides with both families first."
          : "Check every name with both families first."}
      </Text>
      <InvitationAnswers {...{ type, version, approval }} />
    </>
  );
}

export interface EarlierVersionsProps extends Omit<InvitationPartsProps, "projectId"> {
  readonly onChoose: (versionId: string) => void;
}

/** The versions they were shown, to look back at; nothing while there is one. */
export const EarlierVersions = ({ invitation, version, onChoose }: EarlierVersionsProps) => (
  <VersionChoice
    {...{ version, onChoose }}
    versions={invitation.versions}
    coverOf={({ pictures }, size) => (
      <DesignCover design={lookOf(invitation)} url={pictures[0]?.thumbnailUrl} className={size} />
    )}
  />
);
