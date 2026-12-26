/**
 * The guests of a wedding answering at once (AC-34.2, gate G3): 1,500 households in an hour, ten a second at the peak,
 * while the RSVP team keeps its pages open. It fails when 95 in 100 replies take 800 ms or more, when anything is
 * refused that should not be, when a row is there twice, or when the numbers are not the ones the guests gave.
 *
 *   createdb ampm_rsvp_load && DATABASE_URL=…/ampm_rsvp_load pnpm --filter api db:deploy && … db:seed
 *   DATABASE_URL=…/ampm_rsvp_load API_URL=http://localhost:3951 pnpm --filter api load:rsvp
 *
 * `LOAD_MINUTES=3` sends them all at the peak instead. The API it asks must run on the same database, with the
 * IDENTITY_PROVIDER and secrets this script has and without a bot check of its own, and with TRUST_PROXY=1, as each
 * household asks from an address of its own. A reply is sent once, so every run needs a fresh database.
 * It writes guests, so it refuses any database whose name does not end in `_load`: never production.
 */
import { setTimeout as sleep } from "node:timers/promises";

import { Client } from "pg";

import { loadEnv } from "../src/env.js";
import { signInKeysFor } from "../src/identity/sign-in-keys.js";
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
import { writeGuestList, type LoadGuestList } from "./rsvp-load/guest-list.js";
import { faultsOf } from "./rsvp-load/standing.js";
import { visit, type Visit } from "./rsvp-load/visit.js";

const HOMES = 1500;
const TEAM = 8;
const MINUTES = Number(process.env["LOAD_MINUTES"] ?? 60);
const PEAK_A_SECOND = 10;
/** The peak lasts a minute, and begins where two fifths of the hour are over. */
const PEAK = { homes: PEAK_A_SECOND * 60, from: 0.4 };
const P95_LIMIT_MS = 800;
/** The team's pages: the numbers, the needs behind them, the list, and whom to ring. */
const TEAM_LOOKS_MS = 5000;

/** When each household begins, in milliseconds from the start: a minute of ten a second, the others evenly around it. */
function beginnings(): number[] {
  const all = MINUTES * 60_000;
  const isAllPeak = HOMES / PEAK_A_SECOND / 60 >= MINUTES;
  return Array.from({ length: HOMES }, (_, at) => {
    if (isAllPeak) return (at * 1000) / PEAK_A_SECOND;
    return at < PEAK.homes
      ? all * PEAK.from + (at * 1000) / PEAK_A_SECOND
      : (all * (at - PEAK.homes)) / (HOMES - PEAK.homes);
  });
}

/** One of the team with the guests' pages open, reading them again and again. */
async function watch(weddingId: string, caller: Caller, isOver: () => boolean): Promise<Answer[]> {
  const answers: Answer[] = [];
  const at = `/projects-admin/weddings/${weddingId}`;
  const pages = [
    `${at}/guests/headcount`,
    `/guests-admin/guests?projectId=${weddingId}&limit=50`,
    `${at}/guest-calls`,
    `${at}/guests/headcount/needs`,
    `${at}/travel`,
  ];
  for (let turn = 0; !isOver(); turn += 1) {
    answers.push(await ask({ path: pages[turn % pages.length] ?? at }, caller));
    await sleep(TEAM_LOOKS_MS * (0.5 + Math.random()));
  }
  return answers;
}

/** What went wrong, for a second tab's reply is refused on purpose, and is the only one that is. */
const isFault = ({ status, route }: Answer): boolean =>
  status >= 400 && !(status === 409 && route === "/rsvp/reply");

function report(visits: readonly Visit[], team: readonly Answer[]): boolean {
  const guests = visits.flatMap(({ answers }) => answers);
  const replies = guests.filter(({ route }) => route === "/rsvp/reply");
  const times = timesOf(replies);
  const p95 = percentile(times, 0.95);
  console.log(`${visits.length} households, ${guests.length + team.length} answers`);
  console.log(
    `a reply: half under ${inMs(percentile(times, 0.5))}, 95% under ${inMs(p95)}, the slowest ${inMs(percentile(times, 1))}`,
  );
  const failed = [...guests, ...team].filter(isFault);
  for (const line of [...slowest([...guests, ...team]), ...failures(failed)]) console.log(line);
  return failed.length === 0 && p95 < P95_LIMIT_MS;
}

async function run({ weddingId, homes, team }: LoadGuestList) {
  const { tokens } = signInKeysFor(loadEnv());
  const callers = await Promise.all(
    team.map(async ({ subject }, at) => ({
      token: await tokens.mint(subject),
      address: `198.51.100.${at + 1}`,
    })),
  );
  let isOver = false;
  const watching = callers.map((caller) => watch(weddingId, caller, () => isOver));
  const starts = beginnings();
  const visits = await Promise.all(
    homes.map(async (home, at) => {
      await sleep(starts[at] ?? 0);
      return visit(home, at);
    }),
  );
  isOver = true;
  return { visits, watched: (await Promise.all(watching)).flat(), caller: callers[0] };
}

const db = new Client({ connectionString: loadDatabaseUrl() });
await db.connect();
const list = await writeGuestList(
  db,
  { homes: HOMES, team: TEAM },
  signInKeysFor(loadEnv()).guestLinks,
);
const { visits, watched, caller } = await run(list);
const isQuick = report(visits, watched);
const replies = visits.flatMap(({ sent }) => sent ?? []);
const faults = caller
  ? await faultsOf(db, { weddingId: list.weddingId, replies }, caller)
  : ["nobody of the team was there to read the numbers"];
await db.end();
for (const fault of faults) console.log(fault);
console.log(
  `${replies.length} replies sent; the numbers ${faults.length === 0 ? "are" : "are not"} theirs`,
);
if (!isQuick || faults.length > 0 || replies.length !== HOMES) process.exitCode = 1;
