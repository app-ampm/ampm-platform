import { useState } from "react";
import { View } from "react-native";

import type { InvitationVersion } from "@ampm/core";
import { Card, cn, Text, useLayoutAt } from "@ampm/ui";

import { DesignCover } from "@/features/designs/design-cover";
import { lookOf } from "@/features/invitations/invitation-look";
import { VersionPictures } from "@/features/shown-versions/version-pictures";

import { InvitationButtons, type InvitationButtonsProps } from "./invitation-buttons";
import { InvitationTitle, InvitationVersionWords } from "./invitation-words";
import { useInvitationPictureWrites } from "./use-invitation-writes";

export interface InvitationPanelProps extends InvitationButtonsProps {
  readonly projectId: string;
  readonly onChoose: (versionId: string) => void;
}

const WORDS = "gap-3.5 p-4.5 md:p-7";
const WORDS_BESIDE = "w-96 shrink-0";

/** An invitation nobody has written: the cards drawn, and the way to begin. */
function NotStarted(props: InvitationPanelProps) {
  const { invitation, version, rights } = props;
  const isWide = useLayoutAt("lg");
  return (
    <Card padding="none" className={cn("md:rounded-3xl", isWide && "flex-row")} testID="invitation">
      <DesignCover
        design={lookOf(invitation)}
        url={null}
        className={isWide ? "min-h-96 flex-1" : "h-56 w-full"}
      />
      <View className={cn(WORDS, isWide && WORDS_BESIDE)}>
        <InvitationTitle invitation={invitation} version={version} />
        <Text tone="muted">
          {rights.canStart
            ? "Nobody has written it yet. Add the first version with its words, then its pictures."
            : "Nobody has written it yet."}
        </Text>
        <InvitationButtons {...props} />
      </View>
    </Card>
  );
}

/** One version: made afresh for another, whose pictures and words are its own. */
function Started(props: InvitationPanelProps & { readonly version: InvitationVersion }) {
  const { projectId, invitation, version, rights, onChoose } = props;
  const isWide = useLayoutAt("lg");
  const [shownId, show] = useState<string | null>(null);
  const picture = version.pictures.find(({ id }) => id === shownId) ?? version.pictures[0];
  const of = { projectId, invitationId: invitation.id, versionId: version.id };
  const writes = useInvitationPictureWrites(of);
  return (
    <Card padding="none" className={cn("md:rounded-3xl", isWide && "flex-row")} testID="invitation">
      <VersionPictures
        {...{ look: lookOf(invitation), version, rights, writes, picture }}
        // Its words are the next thing, and it may go to the family without a picture.
        needsOne={false}
        example="e.g. The front of the card"
        onShow={show}
        className={isWide ? "min-w-0 flex-1" : undefined}
      />
      <View className={cn(WORDS, isWide && WORDS_BESIDE)}>
        <InvitationTitle invitation={invitation} version={version} />
        <InvitationVersionWords {...{ invitation, version, onChoose }} />
        <InvitationButtons {...props} />
      </View>
    </Card>
  );
}

/**
 * The version that is looked at (Admin-Invitations): its pictures, and beside them what the guests of each side would
 * read, where it is with the family, and what comes next.
 *
 *   <InvitationPanel {...{ projectId, invitation, version, rights }} onChoose={setChosen} onAsk={setAsking} />
 */
export function InvitationPanel(props: InvitationPanelProps) {
  const { version } = props;
  return version ? (
    <Started key={version.id} {...props} version={version} />
  ) : (
    <NotStarted {...props} />
  );
}
