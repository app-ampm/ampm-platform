import { errors, type VersionStatus } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";

const NAMED = { select: { id: true, name: true } } as const;

/** What every version says of itself, whatever it is a version of; the module that owns it reads its own table. */
export const VERSION_SELECT = {
  id: true,
  versionNumber: true,
  summary: true,
  status: true,
  sharedAt: true,
  sender: NAMED,
  approvalId: true,
  approval: {
    select: { answerBy: true, decisions: { select: { approverUserId: true, comment: true } } },
  },
  decidedAt: true,
  decider: NAMED,
  updatedAt: true,
} as const satisfies Prisma.DesignVersionSelect &
  Prisma.InvitationVersionSelect &
  Prisma.MenuVersionSelect;

export type VersionRow = Prisma.DesignVersionGetPayload<{ select: typeof VERSION_SELECT }>;

/** Where a version goes, and what that writes beside it. */
export interface VersionMove {
  readonly status: VersionStatus;
  readonly sharedAt?: Date;
  readonly sharedBy?: string;
  readonly approvalId?: string;
  readonly decidedAt?: Date;
  readonly decidedBy?: string;
}

/** The module's own table of versions, as far as sharing one writes to it. */
export interface VersionTable {
  readonly recordType: "design_version" | "invitation_version" | "menu_version";
  /** Whose pictures are shown with a version; null for a record that has none, such as a menu. */
  readonly picturesAs: "design_version" | "invitation_version" | null;
  /** Moves a version on from where the caller found it. False when it has moved since. */
  move(
    from: { readonly id: string; readonly status: VersionStatus },
    to: VersionMove,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean>;
}

/** The versions of one record, held still by the transaction that changes them. */
export interface HeldVersions {
  readonly projectId: string;
  readonly versions: readonly VersionRow[];
  readonly tx: Prisma.TransactionClient;
}

const FIXED =
  "The family was shown this version, so it stays as it is. Start a new version to change it.";

/** Refuses a change to anything but a draft (AC-09.1). */
export function assertDraft({ status }: Pick<VersionRow, "status">): void {
  if (status !== "draft") throw errors.conflict(FIXED);
}

/** Refuses (409) to take back a version the family is not deciding on. */
export function assertWaiting({ status }: Pick<VersionRow, "status">): void {
  if (status !== "shared") throw errors.conflict("The family isn’t deciding on this version");
}

/** The version among a record's own, or the 404 of one that is not there. */
export function versionIn<V extends VersionRow>(versions: readonly V[], versionId: string): V {
  const version = versions.find(({ id }) => id === versionId);
  if (!version) throw errors.notFound();
  return version;
}

/** The number the next version takes; 409 while there is one in the making, for there is one at a time. */
export function nextNumber(versions: readonly VersionRow[]): number {
  const draft = versions.find(({ status }) => status === "draft");
  if (draft) {
    throw errors.conflict(`Version ${draft.versionNumber} is a draft already. Change that one`);
  }
  return Math.max(0, ...versions.map(({ versionNumber }) => versionNumber)) + 1;
}
