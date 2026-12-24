import type { VersionStatus } from "@ampm/core";

/*
 * Which version counts, of what AMPM shows a family version by version: a design (D-336) or an invitation (D-338).
 */

/** A version, as far as where its record stands goes. */
export interface AnyVersion {
  readonly versionNumber: number;
  readonly status: VersionStatus;
}

/** A version that decides nothing any more: the family was shown a newer one, or AMPM took it back. */
const OVER: readonly VersionStatus[] = ["superseded", "withdrawn"];

function newest<V extends AnyVersion>(versions: readonly V[]): V | null {
  return versions.reduce<V | null>(
    (last, next) => (last && last.versionNumber > next.versionNumber ? last : next),
    null,
  );
}

/**
 * The version a record stands at: the one the family is deciding on, or the one being worked on, or the newest that
 * still counts; null while it has none.
 *
 * @example
 * currentVersionOf([{ versionNumber: 1, status: "approved" }, { versionNumber: 2, status: "withdrawn" }]); // version 1
 */
export function currentVersionOf<V extends AnyVersion>(versions: readonly V[]): V | null {
  return (
    versions.find(({ status }) => status === "shared") ??
    versions.find(({ status }) => status === "draft") ??
    newest(versions.filter(({ status }) => !OVER.includes(status))) ??
    newest(versions)
  );
}

/** Where its versions put a record: with nobody yet, with the team, with the family, or agreed. */
export type VersionsStanding = "not_started" | "with_team" | "with_family" | "agreed";

/**
 * Where a record's versions put it: with the family while they are deciding on one, with the team while one is being
 * worked on, agreed when the newest they answered is the one they said yes to.
 *
 * @example
 * versionsStanding([{ versionNumber: 1, status: "approved" }, { versionNumber: 2, status: "draft" }]); // "with_team"
 */
export function versionsStanding(versions: readonly AnyVersion[]): VersionsStanding {
  const current = currentVersionOf(versions);
  if (current === null) return "not_started";
  if (current.status === "shared") return "with_family";
  return current.status === "approved" ? "agreed" : "with_team";
}

/**
 * Whether the family can look at a version: it was shown to them, and AMPM did not take it back.
 *
 * @example
 * versions.filter(isVersionSeen); // neither the draft nor the one that was withdrawn
 */
export const isVersionSeen = ({ status }: Pick<AnyVersion, "status">): boolean =>
  status !== "draft" && status !== "withdrawn";

/**
 * The newest version the family can look at, whatever they said of it; null while they were shown none.
 *
 * @example
 * lastSeenVersionOf([{ versionNumber: 1, status: "superseded" }, { versionNumber: 2, status: "shared" }]); // version 2
 */
export const lastSeenVersionOf = <V extends AnyVersion>(versions: readonly V[]): V | null =>
  newest(versions.filter(isVersionSeen));
