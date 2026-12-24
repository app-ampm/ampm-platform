import type { ReactNode } from "react";

import type { ClientInvitationDetail, ClientInvitationVersion } from "@ampm/core";
import { Button, Screen, Text } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { PicturePage } from "@/components/picture-page";
import { DesignStage } from "@/features/designs/design-stage";
import { PictureStrip } from "@/features/designs/picture-strip";
import { lookOf } from "@/features/invitations/invitation-look";
import { SideSwitch } from "@/features/invitations/side-switch";
import { WordsCard } from "@/features/invitations/words-card";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { WeddingStopNote } from "@/features/own-weddings/wedding-stop-note";
import { useWindowClass } from "@/navigation/use-window-class";

import { DeskInvitation } from "./desk-invitation";
import { fromLine } from "./family-invitations.format";
import { Answered, EarlierVersions, TitleRow } from "./invitation-parts";
import { useChosenVersion, useShownInvitation } from "./use-shown-invitation";

export interface FamilyInvitationProps {
  readonly projectId: string;
  readonly invitation: ClientInvitationDetail;
  readonly onBack: () => void;
  readonly tabBar?: ReactNode;
}

interface PhoneProps extends FamilyInvitationProps {
  readonly version: ClientInvitationVersion;
  readonly onChoose: (versionId: string) => void;
}

/** App-Invite: the cards up under the status bar, then whose words, the words themselves and the answer. */
function PhoneInvitation(props: PhoneProps) {
  const { projectId, invitation, version, onChoose, onBack, tabBar } = props;
  const { picture, showPicture, words } = useShownInvitation(version);
  const parts = { projectId, invitation, version };
  return (
    <PicturePage
      height="own"
      sheet="night"
      tabBar={tabBar}
      picture={
        <DesignStage
          design={lookOf(invitation)}
          picture={picture}
          reader="client"
          className="h-72 w-full"
        />
      }
      controls={
        // On its own, not in a row: a row would take the presses meant for the picture beside it.
        <Button
          variant="paper"
          size="sm"
          icon="arrow-left"
          accessibilityLabel="Back to your invitations"
          onPress={onBack}
          testID="family-invitation-back"
        />
      }
      testID="family-invitation"
    >
      <EarlierVersions {...{ invitation, version, onChoose }} />
      <PictureStrip pictures={version.pictures} shownId={picture?.id} onShow={showPicture} />
      <WeddingStopNote stop={useWeddingStops()(projectId)} />
      <TitleRow {...parts} />
      <Text tone="muted">{fromLine(version)}</Text>
      <SideSwitch words={words} fullWidth />
      {words.text ? <WordsCard text={words.text} /> : null}
      <Answered {...parts} />
    </PicturePage>
  );
}

/** At a desk it is the same two cards as on the tab, with the way back over them. */
function DeskPage({ projectId, invitation, onBack, tabBar }: FamilyInvitationProps) {
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={
        <BackLink label="Your invitations" onPress={onBack} testID="family-invitation-back" />
      }
      testID="family-invitation"
    >
      <WeddingStopNote stop={useWeddingStops()(projectId)} />
      <DeskInvitation projectId={projectId} invitation={invitation} />
    </Screen>
  );
}

function PhonePage(props: FamilyInvitationProps) {
  const { version, choose } = useChosenVersion(props.invitation);
  if (!version) return null;
  return <PhoneInvitation key={version.id} {...props} version={version} onChoose={choose} />;
}

/**
 * One invitation of the family's (CP-30, App-Invite and Portal-Invites, D-338): the newest version they were shown until
 * another is chosen, with its pictures, its words for each side, and their answer.
 *
 *   <FamilyInvitation projectId={wedding.id} invitation={invitation} onBack={back} tabBar={<AppTabBar />} />
 */
export function FamilyInvitation(props: FamilyInvitationProps) {
  const { isWide } = useWindowClass();
  return isWide ? <DeskPage {...props} /> : <PhonePage {...props} />;
}
