import type { InvitationDetail, InvitationVersion } from "@ampm/core";

import type { VersionMove } from "@/features/shown-versions/version-moves";
import { draftOf, needsAnother } from "@/features/shown-versions/version.format";

import { wordsMissing } from "./invitations.format";
import type { InvitationRights } from "./use-invitation-permissions";

/** What a button on an invitation's page opens over it. */
export type InvitationAsking = VersionMove | "edit" | "start" | "words" | "share";

export type NextStep = "start" | "write" | "share" | "send";

export interface NextStepGiven {
  readonly invitation: Pick<InvitationDetail, "versions">;
  /** The one that is looked at; null while nobody has written any. */
  readonly version: Pick<InvitationVersion, "status" | "words"> | null;
  readonly rights: Pick<InvitationRights, "canStart" | "canEdit" | "canShare">;
  /** Whether the reader may send it to the guests, and it may go. */
  readonly canSend: boolean;
}

/** Whether another version may be started; not while one is in the making, which is looked at instead. */
export const canStartAnother = ({
  invitation,
  rights,
}: Pick<NextStepGiven, "invitation" | "rights">): boolean =>
  rights.canStart && !draftOf(invitation);

/**
 * The one thing to do next about the version that is looked at, for the page's ivory card: write its words, show it to
 * the family, make another where they asked for one, or send what they said yes to. Null while nothing waits for the
 * reader.
 *
 * @example
 * nextStep({ invitation, version, rights, canSend: true }); // "send"
 */
export function nextStep(given: NextStepGiven): NextStep | null {
  const { version, rights, canSend } = given;
  if (version?.status === "draft") {
    if (wordsMissing(version.words) !== null) return rights.canEdit ? "write" : null;
    return rights.canShare ? "share" : null;
  }
  if (needsAnother(version) && canStartAnother(given)) return "start";
  return canSend && version?.status === "approved" ? "send" : null;
}
