import type { InvitationStatus } from "@ampm/core";

import type { PolicyPrincipal } from "./engine";
import { versionsStanding, type AnyVersion, type VersionsStanding } from "./shown-versions";
import { canTransition } from "./transitions";

const INVITATION = "invitation";

/** An invitation's status while it is not put away. */
export type InvitationStanding = Exclude<InvitationStatus, "closed">;

const STATUS: Readonly<Record<VersionsStanding, InvitationStanding>> = {
  not_started: "draft",
  with_team: "draft",
  with_family: "review",
  agreed: "approved",
};

/**
 * Where an invitation's versions put it (permission-matrix §7, D-338). A yes makes it approved, and sends nothing
 * (AC-09.7).
 *
 * @example
 * invitationStanding([{ versionNumber: 1, status: "approved" }]); // "approved"
 */
export const invitationStanding = (versions: readonly AnyVersion[]): InvitationStanding =>
  STATUS[versionsStanding(versions)];

/** The invitation somebody would put away or bring back. */
interface InvitationPlace {
  readonly projectId: string;
  readonly status: InvitationStatus;
}

/**
 * Whether this person may put an invitation away now (permission-matrix §7).
 *
 * @example
 * canCloseInvitation(projectManager, { projectId, status: "review" }); // true on a wedding of theirs
 */
export const canCloseInvitation = (
  principal: PolicyPrincipal,
  { projectId, status }: InvitationPlace,
): boolean => canTransition(principal, INVITATION, status, "closed", { projectId }) !== null;

/** Whether this person may bring back one that was put away; where it then stands is its versions' to say. */
export const canReopenInvitation = (
  principal: PolicyPrincipal,
  { projectId, status }: InvitationPlace,
): boolean =>
  status === "closed" &&
  canTransition(principal, INVITATION, status, "draft", { projectId }) !== null;
