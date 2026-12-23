import { Button, Row } from "@ampm/ui";

import type { InvitationDetail, InvitationVersion } from "@ampm/core";

import type { VersionMove } from "@/features/shown-versions/version-moves";
import { draftOf, needsAnother, nextVersionNumber } from "@/features/shown-versions/version.format";

import { wordsMissing } from "./invitations.format";
import type { InvitationRights } from "./use-invitation-permissions";

/** What a button on an invitation's page opens over it. */
export type InvitationAsking = VersionMove | "edit" | "start" | "words" | "share";

export interface InvitationButtonsProps {
  readonly invitation: InvitationDetail;
  readonly version: InvitationVersion | null;
  readonly rights: InvitationRights;
  readonly onAsk: (asking: InvitationAsking) => void;
}

type DraftProps = InvitationButtonsProps & { readonly version: InvitationVersion };

/** What a draft still allows: the words first, and then the family. */
function DraftButtons({ version, rights, onAsk }: DraftProps) {
  const isWhole = wordsMissing(version.words) === null;
  return (
    <>
      {rights.canShare && isWhole ? (
        <Button icon="send" onPress={() => onAsk("share")} testID="invitation-share">
          Share with the family
        </Button>
      ) : null}
      {rights.canEdit ? (
        <Button
          variant={isWhole ? "secondary" : "primary"}
          onPress={() => onAsk("words")}
          testID="invitation-write"
        >
          {version.words.length > 0 ? "Change the words" : "Write the words"}
        </Button>
      ) : null}
      {rights.canDelete ? (
        <Button variant="ghost" onPress={() => onAsk("delete-version")} testID="invitation-drop">
          Delete this version
        </Button>
      ) : null}
    </>
  );
}

/** Start the next version; not while one is in the making, which is looked at instead. */
function StartButton({ invitation, version, rights, onAsk }: InvitationButtonsProps) {
  if (!rights.canStart || draftOf(invitation)) return null;
  return (
    <Button
      variant={needsAnother(version) ? "primary" : "secondary"}
      icon="plus"
      onPress={() => onAsk("start")}
      testID="invitation-start"
    >
      {`Add version ${nextVersionNumber(invitation)}`}
    </Button>
  );
}

/**
 * What comes next for the version that is looked at: write its words, share it, take back what the family is deciding
 * on, or start another. The one gold button is the next step.
 *
 *   <InvitationButtons {...{ invitation, version, rights }} onAsk={setAsking} />
 */
export function InvitationButtons(props: InvitationButtonsProps) {
  const { version, rights, onAsk } = props;
  const isDraft = version?.status === "draft";
  return (
    <Row gap={2.5} wrap className="mt-auto pt-1">
      {version && isDraft ? <DraftButtons {...props} version={version} /> : null}
      {isDraft ? null : <StartButton {...props} />}
      {version?.status === "shared" && rights.canTakeBack ? (
        <Button
          variant="secondary"
          onPress={() => onAsk("take-back")}
          testID="invitation-take-back"
        >
          Take it back
        </Button>
      ) : null}
    </Row>
  );
}
