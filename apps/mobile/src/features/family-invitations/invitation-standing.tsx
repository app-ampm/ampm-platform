import type { ClientInvitationDetail, ClientInvitationVersion } from "@ampm/core";
import { Text } from "@ampm/ui";

import { AskedPanel } from "@/features/shown-versions/asked-panel";
import { SaidPanel } from "@/features/shown-versions/said-panel";
import { SettledCard } from "@/features/shown-versions/settled-card";
import { isNewest } from "@/features/shown-versions/shown-version.format";
import { useAsked } from "@/features/shown-versions/use-asked";

import { fromLine, NOT_SENT, SENDS_NOTHING } from "./family-invitations.format";
import { InvitationAnswers } from "./invitation-answers";

export interface InvitationStandingProps {
  readonly projectId: string;
  readonly invitation: ClientInvitationDetail;
  /** The one on the page: the newest they were shown, or one before it. */
  readonly version: ClientInvitationVersion;
  /** The buttons stand along a phone's foot. */
  readonly isAskedAtFoot?: boolean | undefined;
}

/** What to do before a yes: the names are what goes wrong. */
const Check = ({ version }: Pick<InvitationStandingProps, "version">) => (
  <Text className="text-md" testID="invitation-check">
    {version.words.length > 1
      ? "Check every name on both sides with both families first."
      : "Check every name with both families first."}
  </Text>
);

/**
 * Beside an invitation (AInvites), or under it on a phone: the answer that is asked of the family, or what they said of
 * it, which goes when they have given it.
 *
 *   <InvitationStanding projectId={wedding.id} invitation={invitation} version={version} />
 */
export function InvitationStanding(props: InvitationStandingProps) {
  const { projectId, invitation, version, isAskedAtFoot } = props;
  const { approval, standing, type, title } = invitation;
  const asked = useAsked(projectId, invitation, version);
  const isNow = isNewest(invitation, version);
  if (isNow && standing === "approved")
    return (
      <SettledCard
        title={`${title} is settled`}
        approval={approval}
        version={version}
        note={NOT_SENT}
      />
    );
  if (!isNow || standing !== "waiting") return <SaidPanel version={version} />;
  if (!asked) return null;
  return (
    <AskedPanel
      title={`${title}, version ${version.versionNumber}`}
      asked={asked}
      about={fromLine(version)}
      after={SENDS_NOTHING}
      answers={(look) => (
        <InvitationAnswers {...{ type, version }} approval={asked.approval} {...look} />
      )}
      isAskedAtFoot={isAskedAtFoot}
      testID="invitation"
    >
      {asked.isYours ? <Check version={version} /> : null}
    </AskedPanel>
  );
}
