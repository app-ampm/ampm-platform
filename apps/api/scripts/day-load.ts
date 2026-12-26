/**
 * A wedding's evening with everybody's phone in their hand (gate G4 of phase 4): twelve of the crew on one wedding that
 * is live, 300 households through four doors, forty moments called and what goes wrong reported, all at the pace of a
 * minute instead of five hours. Every third phone has no signal for two fifths of it; what it kept comes at once when
 * the signal is back, the first list twice. It fails when 95 in 100 answers take 400 ms or more, when something is
 * refused that should not be, or when AMPM does not hold exactly what was pressed, at the time it was pressed.
 *
 *   createdb ampm_day_load && psql ampm_day_load -c "alter database ampm_day_load set timezone = 'UTC'"
 *   DATABASE_URL=…/ampm_day_load pnpm --filter api db:deploy && … db:seed
 *   DATABASE_URL=…/ampm_day_load API_URL=http://localhost:3951 pnpm --filter api load:day
 *
 * The API it asks must run on the same database, with the IDENTITY_PROVIDER and secrets this script has, and with
 * TRUST_PROXY=1, as each phone asks from an address of its own. An evening happens once, so every run needs a fresh
 * database. It writes guests, so it refuses any database whose name does not end in `_load`: never production.
 */
import { setTimeout as sleep } from "node:timers/promises";

import { Client } from "pg";

import { loadEnv } from "../src/env.js";
import { signInKeysFor } from "../src/identity/sign-in-keys.js";
import { writeEvening, type LoadEvening } from "./day-load/evening.js";
import { pagesOf, usePhone, type Evening, type PhoneUser } from "./day-load/phone.js";
import { DARK, pressesOf, skipsAt } from "./day-load/presses.js";
import { faultsOf } from "./day-load/standing.js";
import {
  ask,
  failures,
  inMs,
  loadDatabaseUrl,
  percentile,
  slowest,
  timesOf,
  type Answer,
  type Caller,
} from "./load/answers.js";

const LASTS_MS = Number(process.env["LOAD_SECONDS"] ?? 60) * 1000;
const P95_LIMIT_MS = 400;
const DARK_EVERY = 3;
const STRANGER_LOOKS_MS = 5000;

const { tokens } = signInKeysFor(loadEnv());

/** The sign-in of the person at this place in the list, from an address of their own. */
const callerOf = async (subject: string, at: number): Promise<Caller> => ({
  token: await tokens.mint(subject),
  address: `198.51.100.${at + 1}`,
});

const phonesOf = (evening: LoadEvening): Promise<PhoneUser[]> =>
  Promise.all(
    evening.team.map(async (person, at) => ({
      person,
      caller: await callerOf(person.subject, at),
      presses: pressesOf(evening, person),
      // The second of them is the first of the hospitality team, who calls the moments that clash.
      dark: at % DARK_EVERY === 1 ? DARK : null,
    })),
  );

/** The desk skips the moments the crew calls without a signal, before the crew does. */
async function skipClashes({ weddingId, cues }: LoadEvening, desk: Caller, night: Evening) {
  const answers: Answer[] = [];
  for (const [index, { id }] of cues.filter(({ isClash }) => isClash).entries()) {
    await sleep(Math.max(0, night.startedAt + skipsAt(index) * night.lasts - Date.now()));
    const path = `/projects-admin/weddings/${weddingId}/run-of-show/cues/${id}/status`;
    const body = { status: "skipped", skipReason: "The rain came", version: 1 };
    answers.push(await ask({ path, body, method: "PUT" }, desk));
  }
  return answers;
}

/** Somebody of AMPM who is not on this wedding asks for all of it, and is told it isn't there. */
async function pryInto({ weddingId, stranger }: LoadEvening, night: Evening) {
  const caller = await callerOf(stranger.subject, 100);
  const answers: Answer[] = [];
  while (Date.now() < night.startedAt + night.lasts) {
    for (const path of pagesOf(stranger.role, weddingId)) answers.push(await ask({ path }, caller));
    await sleep(STRANGER_LOOKS_MS);
  }
  return answers;
}

function report(answers: readonly Answer[]): boolean {
  const times = timesOf(answers);
  const p95 = percentile(times, 0.95);
  const failed = answers.filter(({ status }) => status >= 400);
  console.log(
    `${answers.length} answers, ${Math.round((answers.length * 1000) / LASTS_MS)} a second`,
  );
  console.log(
    `half under ${inMs(percentile(times, 0.5))}, 95% under ${inMs(p95)}, the slowest ${inMs(percentile(times, 1))}`,
  );
  for (const line of [...slowest(answers), ...failures(failed)]) console.log(line);
  return failed.length === 0 && p95 < P95_LIMIT_MS;
}

const db = new Client({ connectionString: loadDatabaseUrl() });
await db.connect();
const evening = await writeEvening(db);
const phones = await phonesOf(evening);
const desk = await callerOf(evening.team[0]?.subject ?? "", 50);
const night: Evening = { startedAt: Date.now(), lasts: LASTS_MS };
const [nights, skipped, pried] = await Promise.all([
  Promise.all(phones.map((phone) => usePhone(phone, night, evening.weddingId))),
  skipClashes(evening, desk, night),
  pryInto(evening, night),
]);
const isQuick = report([...nights.flatMap(({ answers }) => answers), ...skipped]);
const told = pried.filter(({ status }) => status !== 404);
const faults = await faultsOf({ evening, nights, desk }, db);
await db.end();
for (const fault of faults) console.log(fault);
if (told.length > 0) console.log(`somebody not on the wedding was answered ${told.length} times`);
const pressed = nights.reduce((sum, { pressed: all }) => sum + all.length, 0);
console.log(
  `${pressed} changes on ${phones.length} phones; what AMPM holds ${faults.length === 0 ? "is" : "is not"} what they did`,
);
if (!isQuick || faults.length > 0 || told.length > 0) process.exitCode = 1;
