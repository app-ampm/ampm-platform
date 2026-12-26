import {
  weddingCheckIns,
  weddingPhoneClashes,
  weddingRunOfShow,
  type PhoneChangeOutcome,
} from "@ampm/core";
import type { Client } from "pg";
import { z } from "zod";

import { ask, type Caller } from "../load/answers.js";
import { countIn } from "../load/rows.js";
import type { LoadEvening } from "./evening.js";
import type { PhoneNight } from "./phone.js";

/* Whether AMPM holds, after the evening, exactly what the phones were pressed: nothing lost, twice, or at another time. */

/** How far a time may be from the one the phone kept: its clock is put right by when its list came. */
const TIME_LIMIT_MS = 2000;
const isWhen = (kept: string, said: string): boolean =>
  Math.abs(Date.parse(kept) - Date.parse(said)) <= TIME_LIMIT_MS;

export interface Told {
  readonly evening: LoadEvening;
  readonly nights: readonly PhoneNight[];
  /** The desk's own sign-in, which reads what stands. */
  readonly desk: Caller;
}

const pressedBy = ({ nights }: Told) => nights.flatMap(({ pressed }) => pressed);
const outcomeOf = (told: Told, id: string): PhoneChangeOutcome | undefined =>
  told.nights.map(({ outcomes }) => outcomes.get(id)).find((outcome) => outcome !== undefined);

/** One part of the wedding, as whoever runs it reads it. */
async function read<T extends z.ZodType>(
  { evening, desk }: Told,
  part: string,
  shape: T,
): Promise<z.output<T>> {
  const path = `/projects-admin/weddings/${evening.weddingId}${part}`;
  const { body } = await ask({ path }, desk);
  return shape.parse(z.object({ data: z.unknown() }).parse(body).data);
}

/** Everybody a door let in is in, once, since the first door said so. */
async function doorFaults(told: Told): Promise<string[]> {
  const { functions } = await read(told, "/check-ins", weddingCheckIns);
  const door = functions.find((one) => one.function.id === told.evening.functionId);
  const firstSaid = new Map<string, string>();
  for (const change of pressedBy(told)) {
    if (change.kind !== "guests_in") continue;
    for (const guestId of change.body.guestIds) {
      const before = firstSaid.get(guestId);
      if (before === undefined || change.happenedAt < before)
        firstSaid.set(guestId, change.happenedAt);
    }
  }
  const inside = new Map(door?.inside.map(({ guestId, at }) => [guestId, at]));
  const faults: string[] = [];
  if (inside.size !== firstSaid.size)
    faults.push(`${inside.size} guests are in, where the doors let in ${firstSaid.size}`);
  const late = [...firstSaid].filter(([guestId, said]) => {
    const kept = inside.get(guestId);
    return kept === undefined || !isWhen(kept, said);
  });
  if (late.length > 0) faults.push(`${late.length} guests are in at another time than was pressed`);
  return faults;
}

/** Each moment stands as its caller said and when they said it; where the desk was faster, as the desk said. */
async function cueFaults(told: Told): Promise<string[]> {
  const { functions } = await read(told, "/run-of-show", weddingRunOfShow);
  const cues = functions.flatMap((one) => one.cues ?? []);
  const faults: string[] = [];
  for (const { id, isClash } of told.evening.cues) {
    const cue = cues.find((one) => one.id === id);
    const said = pressedBy(told).find(
      (change) => change.kind === "cue_move" && change.recordId === id,
    );
    if (!cue || !said) faults.push(`moment ${id} is gone, or nobody called it`);
    else if (isClash && cue.status !== "skipped") faults.push(`a clash ended as ${cue.status}`);
    else if (!isClash && (cue.status !== "done" || !isWhen(cue.endedAt ?? "", said.happenedAt)))
      faults.push(`"${cue.title}" is ${cue.status} at ${cue.endedAt}, not at ${said.happenedAt}`);
  }
  return faults;
}

/** Every change is known once with what became of it, and what was not taken is there for whoever runs the wedding. */
async function changeFaults(told: Told, db: Client): Promise<string[]> {
  const { weddingId, cues } = told.evening;
  const pressed = pressedBy(told);
  const count = (sql: string) => countIn(db, sql, [weddingId]);
  const faults: string[] = [];
  const kept = await count(
    "select count(*)::int as count from phone_changes where project_id = $1",
  );
  if (kept !== pressed.length)
    faults.push(`${kept} changes are known, of ${pressed.length} pressed`);
  const planned = cues.filter(({ isClash }) => isClash).map(({ id }) => id);
  const notTaken = pressed.filter(({ id }) => outcomeOf(told, id) !== "applied");
  const surprises = notTaken.filter(
    (change) => change.kind !== "cue_move" || !planned.includes(change.recordId),
  );
  for (const { kind, id } of surprises)
    faults.push(`a ${kind} was ${outcomeOf(told, id) ?? "never answered"}`);
  const { clashes } = await read(told, "/phone-clashes", weddingPhoneClashes);
  if (clashes.length !== planned.length)
    faults.push(`${clashes.length} clashes are shown, of ${planned.length}`);
  return faults;
}

/** What is reported is there once with its note, and nobody is in at a function twice. */
async function rowFaults(told: Told, db: Client): Promise<string[]> {
  const count = (sql: string) => countIn(db, sql, [told.evening.weddingId]);
  const reports = pressedBy(told).filter(({ kind }) => kind === "incident_report").length;
  const incidents = await count(
    "select count(*)::int as count from incidents where project_id = $1 and title like 'Load report%'",
  );
  const notes = await count(
    `select count(*)::int as count from incident_updates u join incidents i on i.id = u.incident_id
     where i.project_id = $1 and u.body = 'More about ' || i.id`,
  );
  const twice = await count(
    `select count(*)::int as count from (
       select 1 from function_check_ins where project_id = $1 and deleted_at is null
       group by function_id, guest_id having count(*) > 1) twice`,
  );
  const away = await count(
    "select count(*)::int as count from staff_assignments where project_id = $1 and status <> 'on_duty'",
  );
  return [
    incidents === reports ? null : `${incidents} incidents are there, of ${reports} reported`,
    notes === reports ? null : `${notes} notes are there, of ${reports} written`,
    twice === 0 ? null : `${twice} guests are in twice`,
    away === 0 ? null : `${away} of the crew are not on duty`,
  ].filter((fault) => fault !== null);
}

/** What is not as the phones left it; empty when all of it is. */
export async function faultsOf(told: Told, db: Client): Promise<string[]> {
  const again = told.nights.reduce((sum, night) => sum + night.answeredDifferently, 0);
  return [
    ...(again > 0 ? [`${again} lists were answered differently the second time`] : []),
    ...(await doorFaults(told)),
    ...(await cueFaults(told)),
    ...(await changeFaults(told, db)),
    ...(await rowFaults(told, db)),
  ];
}
