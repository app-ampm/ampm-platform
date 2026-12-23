import type { InvitationDetail, InvitationVersion } from "@ampm/core";
import { Row, Stack, StatusChip, Text } from "@ampm/ui";

import { aboutLine } from "@/features/invitations/invitation-look";
import { SideSwitch } from "@/features/invitations/side-switch";
import { useSide } from "@/features/invitations/use-side";
import { WordsCard } from "@/features/invitations/words-card";
import { VersionTabs } from "@/features/shown-versions/version-tabs";
import { fixedNote, versionChip, versionStanding } from "@/features/shown-versions/version.format";

import { invitationChip, wordsMissing } from "./invitations.format";

export interface InvitationTitleProps {
  readonly invitation: InvitationDetail;
  readonly version: InvitationVersion | null;
}

/** What the invitation is called and is, and where the version that is looked at stands. */
export function InvitationTitle({ invitation, version }: InvitationTitleProps) {
  const now = new Date();
  const { status, title } = invitation;
  const chip =
    version && status !== "closed"
      ? versionChip(version, now)
      : invitationChip({ status, current: null }, now);
  return (
    <Stack gap={1.5}>
      <Row gap={3} align="start" justify="between" wrap>
        <Text variant="title" accessibilityRole="header" className="min-w-36 flex-1">
          {title}
        </Text>
        <StatusChip {...chip} testID="invitation-status" />
      </Row>
      <Text tone="muted">{aboutLine(invitation)}</Text>
    </Stack>
  );
}

export interface InvitationVersionWordsProps {
  readonly invitation: InvitationDetail;
  readonly version: InvitationVersion;
  readonly onChoose: (versionId: string) => void;
}

/**
 * One version in words (Admin-Invitations): which it is among them, where it stands with the family, what the guests of
 * each side would read, and what the family said of it.
 *
 *   <InvitationVersionWords invitation={invitation} version={version} onChoose={setChosen} />
 */
export function InvitationVersionWords(props: InvitationVersionWordsProps) {
  const { invitation, version, onChoose } = props;
  const { summary, answer, status, words } = version;
  const sides = useSide(words);
  const fixed = fixedNote(version);
  const missing = status === "draft" ? wordsMissing(words) : null;
  return (
    <>
      <VersionTabs versions={invitation.versions} version={version} onChoose={onChoose} />
      <Text tone="muted" testID="invitation-standing">
        {versionStanding(version, new Date())}
      </Text>
      {answer?.comment ? <Text className="text-lg">{`“${answer.comment}”`}</Text> : null}
      <SideSwitch words={sides} />
      {sides.text ? <WordsCard text={sides.text} /> : null}
      {missing ? <Text tone="muted">{`${missing}.`}</Text> : null}
      {summary ? <Text testID="invitation-summary-shown">{summary}</Text> : null}
      {fixed ? <Text tone="muted">{fixed}</Text> : null}
    </>
  );
}
