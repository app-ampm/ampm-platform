import type { ShownPicture, ShownStanding, ShownVersion } from "@ampm/core";
import { currentVersionOf, versionsStanding, type VersionsStanding } from "@ampm/policy";

import { isoDay } from "../../db/stored-times.js";
import type { ShownRecordPicture } from "../media/record-pictures.service.js";
import { SAMPLE_DECIDER } from "../projects/sample-team.js";
import type { TeamMemberRow } from "../projects/wedding-team.repository.js";
import { answerTo } from "./team-version.view.js";
import type { VersionRow } from "./version.types.js";

/*
 * What a family reads of the versions it was shown, a design's, an invitation's or a menu's. Only what they were shown goes in:
 * whether AMPM is making a next version is not said, here or by where the record stands.
 */

const STANDS: Readonly<Record<VersionsStanding, ShownStanding>> = {
  with_family: "waiting",
  agreed: "approved",
  with_team: "in_progress",
  not_started: "in_progress",
};

/** One version they were shown, with the row it was read from. */
export interface Seen<Row extends VersionRow = VersionRow> {
  readonly row: Row;
  readonly fields: ShownVersion;
}

/** What they were shown of a record: the versions, the newest first, and the one it stands at. */
export interface ShownVersions<Row extends VersionRow = VersionRow> {
  readonly versions: readonly Seen<Row>[];
  readonly current: Seen<Row>;
  readonly standing: ShownStanding;
  /** When they were last shown something of it, or answered. */
  readonly changedAt: string;
}

/** The version as they read it; null for a draft and for one AMPM took back. */
function toSeen<Row extends VersionRow>(row: Row): Seen<Row> | null {
  const { id, versionNumber, status, summary, sharedAt, sender } = row;
  if (status === "draft" || status === "withdrawn" || !sharedAt || !sender) return null;
  const shared = { at: sharedAt.toISOString(), by: sender };
  return { row, fields: { id, versionNumber, status, summary, shared, answer: answerTo(row) } };
}

/** A record's versions as far as they were shown them; null when they were shown none. */
export function toShownVersions<Row extends VersionRow>(
  rows: readonly Row[],
): ShownVersions<Row> | null {
  const versions = rows.map(toSeen).filter((seen) => seen !== null);
  const seen = versions.map(({ row }) => row);
  const at = currentVersionOf(seen);
  const current = versions.find(({ row }) => row === at);
  if (!current) return null;
  const moments = seen.flatMap(({ sharedAt, decidedAt }) => [sharedAt, decidedAt]);
  const last = Math.max(...moments.map((moment) => moment?.getTime() ?? 0));
  const standing = STANDS[versionsStanding(seen)];
  return { versions, current, standing, changedAt: new Date(last).toISOString() };
}

const toPicture = ({ ownerId: _, ...picture }: ShownRecordPicture): ShownPicture => picture;

/** The pictures of one version among those of several. */
export const shownPicturesIn = (
  pictures: readonly ShownRecordPicture[],
  versionId: string,
): ShownPicture[] => pictures.filter(({ ownerId }) => ownerId === versionId).map(toPicture);

/** The version a record stands at with the day they were asked to answer by; null while that can't be read. */
export const toAsked = ({ row, fields }: Seen): (ShownVersion & { answerBy: string }) | null =>
  row.approval && { ...fields, answerBy: isoDay(row.approval.answerBy) };

/** The same for a card that shows its first picture. */
export function toShownCurrent(
  seen: Seen,
  covers: readonly ShownRecordPicture[],
): (ShownVersion & { answerBy: string; cover: ShownPicture | null }) | null {
  const asked = toAsked(seen);
  const [cover = null] = shownPicturesIn(covers, seen.row.id);
  return asked && { ...asked, cover };
}

/** A card, as far as its place among the others goes. */
interface Card {
  readonly standing: ShownStanding;
  readonly changedAt: string;
  readonly current: { readonly answerBy: string };
}

/** Those that wait for them first, the soonest at the top; then what changed last. */
export function forTheFamily<Item extends Card>(items: readonly Item[]): Item[] {
  const isWaiting = ({ standing }: Item): boolean => standing === "waiting";
  const waiting = items.filter(isWaiting);
  const others = items.filter((item) => !isWaiting(item));
  return [
    ...waiting.sort((a, b) => a.current.answerBy.localeCompare(b.current.answerBy)),
    ...others.sort((a, b) => b.changedAt.localeCompare(a.changedAt)),
  ];
}

/**
 * The sample wedding is written by the demo's own login; its reader is told of the invented people instead: `who` of
 * AMPM showed it, and who of the family answered.
 */
export function inTheSample<V extends Pick<ShownVersion, "shared" | "answer">>(
  version: V,
  { id, name }: Pick<TeamMemberRow, "id" | "name">,
): V {
  const { shared, answer } = version;
  return {
    ...version,
    shared: { ...shared, by: { id, name } },
    answer: answer && { ...answer, by: SAMPLE_DECIDER },
  };
}
