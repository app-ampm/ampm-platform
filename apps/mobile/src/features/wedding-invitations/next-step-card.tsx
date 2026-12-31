import type { InvitationDetail, InvitationVersion } from "@ampm/core";
import { Button, Text, type ButtonProps } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { sendInvitationHref } from "@/features/guest-messages/guest-messages.format";
import { nextVersionNumber } from "@/features/shown-versions/version.format";
import { usePageLink } from "@/navigation/use-page-link";

import { startLabel, wordsMissing } from "./invitations.format";
import type { InvitationAsking, NextStep } from "./next-step";

export interface NextStepCardProps {
  readonly step: NextStep;
  readonly projectId: string;
  readonly invitation: InvitationDetail;
  readonly version: InvitationVersion | null;
  readonly onAsk: (asking: InvitationAsking) => void;
}

interface Words {
  readonly title: string;
  readonly text: string;
}

/** Why another version is the next step. */
function startWords({ invitation, version }: NextStepCardProps): Words {
  const next = `version ${nextVersionNumber(invitation)}`;
  switch (version?.status) {
    case undefined:
      return {
        title: "Nobody has written it yet",
        text: "Add the first version with its words, then its pictures.",
      };
    case "revision_requested":
      return {
        title: "They asked for changes",
        text: `Make them in ${next}. The family sees it once you share it.`,
      };
    case "rejected":
      return {
        title: "They said no",
        text: `Show them something else in ${next}. The family sees it once you share it.`,
      };
    default:
      return {
        title: `It needs ${next}`,
        text: "The last one was taken back. The family sees the next once you share it.",
      };
  }
}

function wordsOf(props: NextStepCardProps): Words {
  const { step, version } = props;
  switch (step) {
    case "start":
      return startWords(props);
    case "write":
      return {
        title: wordsMissing(version?.words ?? []) ?? "Write the words",
        text: "The family says yes to every word their guests will read.",
      };
    case "share":
      return {
        title: `Show them version ${version?.versionNumber ?? 1}`,
        text: "The family reads it and answers. Nothing in it can change after that.",
      };
    case "send":
      return {
        title: "Ready for the guests",
        text: "The family said yes to it. Choose who gets it, and when.",
      };
  }
}

/** The button that does it; sending has a page of its own. */
function useDoing({ step, projectId, invitation, version, onAsk }: NextStepCardProps): ButtonProps {
  const link = usePageLink();
  switch (step) {
    case "start":
      return {
        onPress: () => onAsk("start"),
        testID: "invitation-start",
        children: startLabel(invitation),
      };
    case "write":
      return {
        onPress: () => onAsk("words"),
        testID: "invitation-write",
        children: version?.words.length ? "Change the words" : "Write the words",
      };
    case "share":
      return {
        onPress: () => onAsk("share"),
        testID: "invitation-share",
        children: "Share with the family",
      };
    case "send":
      return {
        ...link(sendInvitationHref(projectId, invitation.id)),
        testID: "invitation-send",
        children: "Send it",
      };
  }
}

/**
 * The one thing to do next about an invitation, on the page's ivory card (ADesignTeam, ASendInvites).
 *
 *   <NextStepCard {...{ step, projectId, invitation, version }} onAsk={setAsking} />
 */
export function NextStepCard(props: NextStepCardProps) {
  const { title, text } = wordsOf(props);
  return (
    <Panel tone="ivory" title={title} testID="invitation-next">
      <Text className="pb-2 text-md">{text}</Text>
      <Button size="lg" fullWidth {...useDoing(props)} />
    </Panel>
  );
}
