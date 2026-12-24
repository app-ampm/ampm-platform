/**
 * The team's workspace under load (AC-34.3, gate G2): a hundred people on forty weddings, each opening the pages of
 * their role as the app does, one after the other. It fails when 95 in 100 answers take 400 ms or more, or any answer
 * is an error.
 *
 *   createdb ampm_load && DATABASE_URL=…/ampm_load pnpm --filter api db:deploy && … db:seed
 *   DATABASE_URL=…/ampm_load API_URL=http://localhost:3951 pnpm --filter api load:weddings
 *
 * The API it asks must run on the same database, with the IDENTITY_PROVIDER and secrets this script has, and with
 * TRUST_PROXY=1, as each person asks from an address of their own.
 * It writes weddings and people, so it refuses any database whose name does not end in `_load`: never production.
 */
import { setTimeout as sleep } from "node:timers/promises";

import { Client } from "pg";
import { z } from "zod";

import { loadEnv } from "../src/env.js";
import { signInKeysFor } from "../src/identity/sign-in-keys.js";
import { readWedding, writeCopy } from "./wedding-load/copy-wedding.js";
import { askedBy, ROUNDS } from "./wedding-load/pages.js";
import { loadStaff, writeStaff, type LoadPerson } from "./wedding-load/staff.js";

const WEDDINGS = 40;
const RUN_SECONDS = Number(process.env["LOAD_SECONDS"] ?? 60);
/** How long a person looks at a page before the next: 4 to 10 seconds. */
const LOOKS_MS = { least: 4000, most: 10_000 };
const P95_LIMIT_MS = 400;

const databaseUrl = process.env["DATABASE_URL"] ?? "";
if (!new URL(databaseUrl).pathname.endsWith("_load"))
  throw new Error("DATABASE_URL must name a database that ends in _load");
const apiUrl = (process.env["API_URL"] ?? "http://localhost:3951").replace(/\/+$/, "");

interface Answer {
  readonly route: string;
  readonly status: number;
  readonly ms: number;
}

/** A wedding to open, and one line of its budget. */
const targetSchema = z.object({ wedding: z.uuid(), line: z.uuid() });

interface Load {
  readonly weddings: readonly z.infer<typeof targetSchema>[];
  readonly staff: readonly LoadPerson[];
}

/** Each wedding whose code starts so, in order, with one line of its budget that the family agreed. */
async function weddingsLike(db: Client, code: string): Promise<Load["weddings"]> {
  const found = await db.query(
    `select p.id as wedding, min(l.id::text) as line from wedding_projects p join budget_lines l on l.project_id = p.id
     where p.code like $1 and l.status = 'approved' group by p.id order by p.created_at, p.id`,
    [code],
  );
  return z.array(targetSchema).parse(found.rows);
}

/** Forty copies of the seeded wedding, and the hundred people; written once, and found again on a later run. */
async function prepare(db: Client): Promise<Load> {
  const staff = loadStaff(WEDDINGS);
  const before = await weddingsLike(db, "LOAD-%");
  if (before.length === WEDDINGS) return { weddings: before, staff };
  const [seeded] = await weddingsLike(db, "AMPM-2026-001");
  if (!seeded) throw new Error("The seeded wedding is missing: run db:seed on this database first");
  const rows = await readWedding(db, seeded.wedding);
  // A copy's records name one another before they are all in, so keys are not checked row by row.
  await db.query("begin");
  await db.query("set local session_replication_role = replica");
  for (let number = 1; number <= WEDDINGS; number += 1) await writeCopy(db, rows, number);
  const weddings = await weddingsLike(db, "LOAD-%");
  await writeStaff(
    db,
    staff,
    weddings.map(({ wedding }) => wedding),
  );
  await db.query(
    `update configurations set value_json = value_json || '{"weddings": true}' where config_key = 'feature.flags'`,
  );
  await db.query("commit");
  await db.query("analyze");
  return { weddings, staff };
}

/** Who asks: their sign-in, and a network of their own, or the limit on one network would stop the hundred. */
interface Caller {
  readonly token: string;
  readonly address: string;
}

async function ask(path: string, { token, address }: Caller): Promise<Answer> {
  const from = performance.now();
  const answer = await fetch(`${apiUrl}${path}`, {
    headers: { authorization: `Bearer ${token}`, "x-forwarded-for": address },
  });
  await answer.arrayBuffer();
  const route = path.replaceAll(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id");
  return { route, status: answer.status, ms: performance.now() - from };
}

const looks = (): number => LOOKS_MS.least + Math.random() * (LOOKS_MS.most - LOOKS_MS.least);

/** One person's minute: page after page of their role, on their own weddings in turn. */
async function work(person: LoadPerson, caller: Caller, load: Load, until: number) {
  const answers: Answer[] = [];
  const pages: number[] = [];
  const round = ROUNDS[person.role];
  await sleep(Math.random() * LOOKS_MS.most);
  for (let turn = 0; Date.now() < until; turn += 1) {
    const page = round[turn % round.length];
    const ids = load.weddings[person.weddings[turn % person.weddings.length] ?? 0];
    if (!page || !ids) break;
    const from = performance.now();
    answers.push(
      ...(await Promise.all(askedBy(person.role, page, ids).map((path) => ask(path, caller)))),
    );
    pages.push(performance.now() - from);
    await sleep(looks());
  }
  return { answers, pages };
}

/** The answers in heaps, by what `nameOf` calls each. */
function heaps(answers: readonly Answer[], nameOf: (answer: Answer) => string) {
  const found = new Map<string, Answer[]>();
  for (const answer of answers) {
    const name = nameOf(answer);
    found.set(name, [...(found.get(name) ?? []), answer]);
  }
  return [...found];
}

/** The time that so many in a hundred stayed under. */
function percentile(times: readonly number[], part: number): number {
  const sorted = [...times].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * part) - 1)] ?? 0;
}

const ms = (value: number): string => `${Math.round(value)} ms`.padStart(8);

function report(answers: readonly Answer[], pages: readonly number[]): boolean {
  const times = answers.map(({ ms: time }) => time);
  const failed = answers.filter(({ status }) => status >= 400);
  const slowest = heaps(answers, ({ route }) => route)
    .map(([route, all]) => ({
      route,
      count: all.length,
      p95: percentile(
        all.map((one) => one.ms),
        0.95,
      ),
    }))
    .sort((a, b) => b.p95 - a.p95)
    .slice(0, 12);
  console.log(
    `${answers.length} answers in ${RUN_SECONDS} s, ${Math.round(answers.length / RUN_SECONDS)} a second`,
  );
  console.log(
    `half under ${ms(percentile(times, 0.5))}, 95% under ${ms(percentile(times, 0.95))}, 99% under ${ms(percentile(times, 0.99))}`,
  );
  console.log(
    `a whole page: half under ${ms(percentile(pages, 0.5))}, 95% under ${ms(percentile(pages, 0.95))}`,
  );
  for (const { route, count, p95 } of slowest)
    console.log(`${ms(p95)}  ${String(count).padStart(5)}  ${route}`);
  for (const [what, all] of heaps(failed, ({ status, route }) => `${status} ${route}`))
    console.log(`failed ${all.length} times: ${what}`);
  return failed.length === 0 && percentile(times, 0.95) < P95_LIMIT_MS;
}

const db = new Client({ connectionString: databaseUrl });
await db.connect();
const load = await prepare(db);
await db.end();

const { tokens } = signInKeysFor(loadEnv());
const until = Date.now() + RUN_SECONDS * 1000;
const done = await Promise.all(
  load.staff.map(async (person, index) => {
    const token = await tokens.mint(person.subject);
    return work(person, { token, address: `198.51.100.${index + 1}` }, load, until);
  }),
);
const isGood = report(
  done.flatMap(({ answers }) => answers),
  done.flatMap(({ pages }) => pages),
);
if (!isGood) process.exitCode = 1;
