import type { ClientInvitationDetail } from "@ampm/core";
import { Card, Columns, Row, Stack, Text } from "@ampm/ui";

import { DesignStage } from "@/features/designs/design-stage";
import { PictureStrip } from "@/features/designs/picture-strip";
import { aboutLine, lookOf } from "@/features/invitations/invitation-look";
import { SideSwitch } from "@/features/invitations/side-switch";
import { WordsCard } from "@/features/invitations/words-card";

import { fromLine } from "./family-invitations.format";
import {
  Answered,
  EarlierVersions,
  StandingChip,
  type EarlierVersionsProps,
  type InvitationPartsProps,
} from "./invitation-parts";
import { useChosenVersion, useShownInvitation } from "./use-shown-invitation";

type VersionProps = InvitationPartsProps & Pick<EarlierVersionsProps, "onChoose">;

/** The cards on deep peacock at the left, and the words on paper at the right. */
function DeskVersion(props: VersionProps) {
  const { invitation, version, onChoose } = props;
  const { picture, showPicture, words } = useShownInvitation(version);
  return (
    <Stack gap={4.5} testID="family-invitation-desk">
      <Columns ratios={[1.2, 1]} at="lg" gap={4.5} align="start">
        <Card tone="peacock" className="gap-4.5 rounded-3xl p-6">
          <DesignStage
            design={lookOf(invitation)}
            picture={picture}
            reader="client"
            // Framed in night: a picture of any shape stands whole in it.
            className="on-night h-96 w-full rounded-2xl lg:h-112"
          />
          <PictureStrip pictures={version.pictures} shownId={picture?.id} onShow={showPicture} />
          <Row gap={3.5} justify="between" wrap>
            <Text variant="title" accessibilityRole="header" className="min-w-36 flex-1">
              {invitation.title}
            </Text>
            <SideSwitch words={words} />
          </Row>
          <Text>{fromLine(version)}</Text>
          <Text tone="muted">{aboutLine(invitation)}</Text>
        </Card>
        <Card tone="paper" className="gap-4.5 rounded-3xl p-6" testID="invitation-paper">
          <Row gap={3} justify="between" wrap>
            <Text variant="heading" accessibilityRole="header" className="min-w-0 flex-1 text-2xl">
              The words
            </Text>
            <StandingChip {...props} />
          </Row>
          {words.text ? <WordsCard text={words.text} tone="flat" /> : null}
          <Answered {...props} />
        </Card>
      </Columns>
      <EarlierVersions {...{ invitation, version, onChoose }} />
    </Stack>
  );
}

export interface DeskInvitationProps {
  readonly projectId: string;
  readonly invitation: ClientInvitationDetail;
}

/**
 * One invitation at a desk (Portal-Invites, CP-30): on its own page, and first on the tab with all of them.
 *
 *   <DeskInvitation projectId={wedding.id} invitation={invitation} />
 */
export function DeskInvitation({ projectId, invitation }: DeskInvitationProps) {
  const { version, choose } = useChosenVersion(invitation);
  if (!version) return null;
  return <DeskVersion key={version.id} {...{ projectId, invitation, version }} onChoose={choose} />;
}
