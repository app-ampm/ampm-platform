/**
 * Hotel search and detail under load (AC-34.1, AC-04.6): a hundred clients with a plan look through a catalogue of five
 * hundred hotels, searching, narrowing and opening one after the other. It fails when 95 in 100 searches take 400 ms or
 * more, 95 in 100 hotels 600 ms or more, or more than one answer in a thousand is an error.
 *
 *   createdb ampm_load && DATABASE_URL=…/ampm_load pnpm --filter api db:deploy && … db:seed
 *   DATABASE_URL=…/ampm_load API_URL=http://localhost:3951 pnpm --filter api load:hotels
 *
 * The API it asks must run on the same database, with the IDENTITY_PROVIDER and secrets this script has, and with
 * TRUST_PROXY=1, as each person asks from an address of their own. LOAD_SECONDS sets how long it runs (600 is the
 * ten minutes the case names).
 * It writes hotels and people, so it refuses any database whose name does not end in `_load`: never production.
 */
import { setTimeout as sleep } from "node:timers/promises";

import { Client } from "pg";

import { loadEnv } from "../src/env.js";
import { signInKeysFor } from "../src/identity/sign-in-keys.js";
import { prepareHotels, type HotelLoad } from "./hotel-load/catalogue.js";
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

const PEOPLE = 100;
const RUN_SECONDS = Number(process.env["LOAD_SECONDS"] ?? 60);
/** How long a person looks at a page before the next: 2 to 6 seconds. */
const LOOKS_MS = { least: 2000, most: 6000 };
const SEARCH_P95_MS = 400;
const DETAIL_P95_MS = 600;
const MOST_FAILED = 0.001;

const databaseUrl = loadDatabaseUrl();

const looks = (): number => LOOKS_MS.least + Math.random() * (LOOKS_MS.most - LOOKS_MS.least);
const oneOf = <T>(all: readonly T[], turn: number): T | undefined => all[turn % all.length];

/** What somebody looks for, one search after the other: a place, a name, and what the hotel must have. */
function searches({ destinations }: HotelLoad, turn: number): string {
  const place = oneOf(destinations, turn * 7) ?? "";
  const asked = [
    "limit=20",
    `limit=20&destinationId=${place}`,
    `limit=20&q=Palace%20${turn % 50}`,
    "limit=20&minGuestCapacity=300&minRooms=80",
    `limit=20&destinationId=${place}&star=5`,
    "limit=20&verifiedRatesOnly=true",
  ];
  return `/hotels?${oneOf(asked, turn) ?? ""}`;
}

/** One person's evening: a search, then two of the hotels, and again. */
async function browse(index: number, caller: Caller, load: HotelLoad, until: number) {
  const found: { searches: Answer[]; details: Answer[] } = { searches: [], details: [] };
  await sleep(Math.random() * LOOKS_MS.most);
  for (let turn = index; Date.now() < until; turn += 1) {
    found.searches.push(await ask({ path: searches(load, turn) }, caller));
    await sleep(looks());
    for (const step of [1, 2]) {
      const hotel = oneOf(load.hotels, turn * 31 + step) ?? "";
      found.details.push(await ask({ path: `/hotels/${hotel}` }, caller));
      await sleep(looks());
    }
  }
  return found;
}

/** Says how long one kind took, and whether 95 in 100 stayed under its limit. */
function isQuick(what: string, answers: readonly Answer[], limitMs: number): boolean {
  const times = timesOf(answers);
  const p95 = percentile(times, 0.95);
  console.log(
    `${what}: ${answers.length}, half under ${inMs(percentile(times, 0.5))}, 95% under ${inMs(p95)} (limit ${limitMs} ms)`,
  );
  return answers.length > 0 && p95 < limitMs;
}

const db = new Client({ connectionString: databaseUrl });
await db.connect();
const load = await prepareHotels(db, PEOPLE);
await db.end();

const { tokens } = signInKeysFor(loadEnv());
const until = Date.now() + RUN_SECONDS * 1000;
const done = await Promise.all(
  load.subjects.map(async (subject, index) => {
    const caller = { token: await tokens.mint(subject), address: `198.51.100.${index + 1}` };
    return browse(index, caller, load, until);
  }),
);
const searched = done.flatMap((each) => each.searches);
const opened = done.flatMap((each) => each.details);
const all = [...searched, ...opened];
const failed = all.filter(({ status }) => status >= 400);
console.log(`${load.hotels.length} hotels, ${PEOPLE} people, ${RUN_SECONDS} s`);
const quick = [
  isQuick("searches", searched, SEARCH_P95_MS),
  isQuick("hotels opened", opened, DETAIL_P95_MS),
];
console.log(`${failed.length} of ${all.length} failed`);
for (const line of [...slowest(all, 6), ...failures(failed)]) console.log(line);
if (quick.includes(false) || failed.length > all.length * MOST_FAILED) process.exitCode = 1;
