import type { DesignStatus, DesignVersionStatus } from "@ampm/core";

import type { PolicyPrincipal } from "./engine";
import { canTransition } from "./transitions";

const DESIGN = "design_item";

/** A design's status while it is not put away. */
export type DesignStanding = Exclude<DesignStatus, "archived">;

interface Version {
  readonly versionNumber: number;
  readonly status: DesignVersionStatus;
}

/** A version that decides nothing any more: the family was shown a newer one, or AMPM took it back. */
const OVER: readonly DesignVersionStatus[] = ["superseded", "withdrawn"];

function newest<V extends Version>(versions: readonly V[]): V | null {
  return versions.reduce<V | null>(
    (last, next) => (last && last.versionNumber > next.versionNumber ? last : next),
    null,
  );
}

/**
 * The version a design stands at (D-336): the one the family is deciding on, or the one being worked on, or the
 * newest that still counts; null while it has none.
 *
 * @example
 * designCurrent([{ versionNumber: 1, status: "approved" }, { versionNumber: 2, status: "withdrawn" }]); // version 1
 */
export function designCurrent<V extends Version>(versions: readonly V[]): V | null {
  return (
    versions.find(({ status }) => status === "shared") ??
    versions.find(({ status }) => status === "draft") ??
    newest(versions.filter(({ status }) => !OVER.includes(status))) ??
    newest(versions)
  );
}

/**
 * Where a design's versions put it (permission-matrix §7, D-336): with the family while they are deciding on one, with
 * the team while one is being worked on, approved when the newest they answered is the one they agreed to.
 *
 * @example
 * designStanding([{ versionNumber: 1, status: "approved" }, { versionNumber: 2, status: "draft" }]); // "in_progress"
 */
export function designStanding(versions: readonly Version[]): DesignStanding {
  const current = designCurrent(versions);
  if (current === null) return "briefing";
  if (current.status === "shared") return "review";
  return current.status === "approved" ? "approved" : "in_progress";
}

/**
 * Whether the family can look at a version: it was shown to them, and AMPM did not take it back.
 *
 * @example
 * versions.filter(isDesignVersionSeen); // neither the draft nor the one that was withdrawn
 */
export const isDesignVersionSeen = ({ status }: Pick<Version, "status">): boolean =>
  status !== "draft" && status !== "withdrawn";

/**
 * The one version of a design that is talked about with the family (AC-09.5, D-337): the newest it can look at. What
 * was said of the ones before it is a record; null while the family has seen none.
 *
 * @example
 * designTalkedAbout([{ versionNumber: 1, status: "superseded" }, { versionNumber: 2, status: "shared" }]); // version 2
 */
export const designTalkedAbout = <V extends Version>(versions: readonly V[]): V | null =>
  newest(versions.filter(isDesignVersionSeen));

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
