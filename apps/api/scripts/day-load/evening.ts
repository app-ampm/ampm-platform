import { randomUUID } from "node:crypto";

import type { Client } from "pg";

import { newId } from "../../src/db/new-id.js";
import { idsIn, writeRows } from "../load/rows.js";
import { homesOf } from "../rsvp-load/guest-list.js";
import { readWedding, writeCopy } from "../wedding-load/copy-wedding.js";
import { writeStaff, type LoadPerson } from "../wedding-load/staff.js";

/*
 * One evening that is going on: a copy of the seeded wedding whose sangeet is live tonight, with 300 households who all
 * said they come, forty moments in its run of show, and the dozen who work on it, each with a shift.
 */

const HOMES = 300;
const CUES = 40;
/** Moments the crew mark done without a signal while the desk skips them: each must end as a clash, never silently. */
const CLASHES = 3;

const TEAM = {
  project_manager: 1,
  hospitality: 3,
  rsvp_team: 4,
  vendor_coordinator: 2,
  creative: 2,
} as const;
export type DayRole = keyof typeof TEAM;
const ROLES: readonly DayRole[] = [
  "project_manager",
  "hospitality",
  "rsvp_team",
  "vendor_coordinator",
  "creative",
];

export interface OnDuty extends LoadPerson<DayRole> {
  readonly shiftId: string;
}

export interface LoadCue {
  readonly id: string;
  readonly ownerId: string;
  /** Whether its caller and the desk will disagree. */
  readonly isClash: boolean;
}

export interface LoadEvening {
  readonly weddingId: string;
  readonly functionId: string;
  readonly team: readonly OnDuty[];
  /** Somebody of the same role on no wedding at all. */
  readonly stranger: LoadPerson<DayRole>;
  readonly cues: readonly LoadCue[];
  /** The guests of each household. */
  readonly homes: readonly (readonly string[])[];
}

const personOf = (role: DayRole, weddings: readonly number[]): LoadPerson<DayRole> => {
  const id = randomUUID();
  return { id, role, weddings, subject: `local:load-day-${role}-${id.slice(0, 8)}` };
};

/** The seeded wedding again, going on now, with its sangeet live. */
async function writeWedding(db: Client) {
  const [seeded] = await idsIn(db, "select id from wedding_projects where code = 'AMPM-2026-001'");
  if (!seeded) throw new Error("The seeded wedding is missing: run db:seed on this database first");
  await writeCopy(db, await readWedding(db, seeded), 1);
  const [weddingId = ""] = await idsIn(
    db,
    `update wedding_projects set status = 'live',
       date_from = (now() at time zone 'Asia/Kolkata')::date - 1,
       date_to = (now() at time zone 'Asia/Kolkata')::date + 1
     where code = 'LOAD-1' returning id`,
  );
  const [functionId = ""] = await idsIn(
    db,
    `update functions set status = 'confirmed', readiness_status = 'live', went_live_at = now() - interval '1 hour',
       function_date = (now() at time zone 'Asia/Kolkata')::date, start_time = '19:30', end_time = '01:00'
     where project_id = $1 and name = 'Sangeet' returning id`,
    [weddingId],
  );
  return { weddingId, functionId };
}

const MINUTE = 60_000;
/** An hour ago: what happens tonight can only have happened after it was written down. */
const anHourAgo = (): string => new Date(Date.now() - 60 * MINUTE).toISOString();

function cuesOf(at: { project_id: string; function_id: string }, team: readonly OnDuty[]) {
  const [manager, crew] = [team[0], team.find(({ role }) => role === "hospitality")];
  return Array.from({ length: CUES }, (_, index) => {
    // The clashes come one after the other in the middle of the evening, when the crew's signal is gone.
    const isClash = index >= CUES / 2 && index < CUES / 2 + CLASHES;
    const start = new Date(Date.now() + (index - 5) * 5 * MINUTE).toISOString();
    return {
      row: {
        ...{ ...at, id: newId(), sequence: index + 1, cue: `Load moment ${index + 1}` },
        ...{ planned_start: start, created_at: anHourAgo(), status: "pending", version: 1 },
        owner_user_id: (isClash ? crew : manager)?.id ?? null,
      },
      isClash,
    };
  });
}

const shiftOf = ({ id, shiftId }: OnDuty, at: { project_id: string; function_id: string }) => ({
  ...{ ...at, id: shiftId, user_id: id, on_site_role: "guests", status: "confirmed" },
  ...{ shift_start: anHourAgo(), shift_end: new Date(Date.now() + 300 * MINUTE).toISOString() },
  ...{ created_at: anHourAgo(), version: 1 },
});

/** Writes the evening; each run begins on a fresh database, as an evening happens once. */
export async function writeEvening(db: Client): Promise<LoadEvening> {
  await db.query("begin");
  await db.query("set local session_replication_role = replica");
  const { weddingId, functionId } = await writeWedding(db);
  const team = ROLES.flatMap((role) =>
    Array.from({ length: TEAM[role] }, () => ({ ...personOf(role, [0]), shiftId: newId() })),
  );
  const stranger = personOf("hospitality", []);
  await writeStaff(db, [...team, stranger], [weddingId]);
  const of = { project_id: weddingId };
  const { homes, asked } = homesOf(of, HOMES, [functionId], true);
  const families = homes.map(({ home }) => home);
  await writeRows(db, "family_groups", families);
  const people = homes.flatMap(({ guests }) => guests);
  await writeRows(db, "guests", people);
  await writeRows(db, "guest_function_attendance", asked);
  const at = { ...of, function_id: functionId };
  const cues = cuesOf(at, team);
  const cueRows = cues.map(({ row }) => row);
  await writeRows(db, "run_of_show_items", cueRows);
  const shifts = team.map((person) => shiftOf(person, at));
  await writeRows(db, "staff_assignments", shifts);
  const on = '{"weddings": true, "guests": true, "wedding_day": true}';
  await db.query(
    "update configurations set value_json = value_json || $1::jsonb where config_key = 'feature.flags'",
    [on],
  );
  await db.query("commit");
  await db.query("analyze");
  return {
    ...{ weddingId, functionId, team, stranger },
    cues: cues.map(({ row, isClash }) => ({
      ...{ id: row.id, ownerId: row.owner_user_id ?? "", isClash },
    })),
    homes: homes.map(({ guests }) => guests.map(({ id }) => id)),
  };
}
