import type { DesignStatus } from "@ampm/core";

import type { PolicyPrincipal } from "./engine";
import { versionsStanding, type AnyVersion, type VersionsStanding } from "./shown-versions";
import { canTransition } from "./transitions";

const DESIGN = "design_item";

/** A design's status while it is not put away. */
export type DesignStanding = Exclude<DesignStatus, "archived">;

const STATUS: Readonly<Record<VersionsStanding, DesignStanding>> = {
  not_started: "briefing",
  with_team: "in_progress",
  with_family: "review",
  agreed: "approved",
};

/**
 * Where a design's versions put it (permission-matrix §7, D-336).
 *
 * @example
 * designStanding([{ versionNumber: 1, status: "approved" }, { versionNumber: 2, status: "draft" }]); // "in_progress"
 */
export const designStanding = (versions: readonly AnyVersion[]): DesignStanding =>
  STATUS[versionsStanding(versions)];

/** The design somebody would put away or bring back. */
interface DesignPlace {
  readonly projectId: string;
  readonly status: DesignStatus;
}

/**
 * Whether this person may put a design away now (permission-matrix §7).
 *
 * @example
 * canPutDesignAway(creativeLead, { projectId, status: "review" }); // true on a wedding of theirs
 */
export const canPutDesignAway = (
  principal: PolicyPrincipal,
  { projectId, status }: DesignPlace,
): boolean => canTransition(principal, DESIGN, status, "archived", { projectId }) !== null;

/** Whether this person may bring back a design that was put away; where it then stands is its versions' to say. */
export const canBringDesignBack = (
  principal: PolicyPrincipal,
  { projectId, status }: DesignPlace,
): boolean =>
  status === "archived" &&
  canTransition(principal, DESIGN, status, "in_progress", { projectId }) !== null;
