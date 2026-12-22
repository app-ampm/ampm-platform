// node --test infra/uptime-timer/worker.test.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import worker from "./worker.mjs";

const started = async () => Response.json({ workflow_run_id: 1 });
const healthy = async () => new Response('{"status":"ok"}');
const root = new URL("../../", import.meta.url);

/**
 * Runs the timer once as Cloudflare does, with AMPM's and GitHub's answers stubbed. Returns what it asked of
 * AMPM, what it asked of GitHub, and how the run ended.
 */
async function run(t, env, { github = started, ampm = healthy } = {}) {
  const asked = [];
  const starts = [];
  t.mock.method(globalThis, "fetch", async (address, request) => {
    const toGitHub = new URL(address).hostname === "api.github.com";
    (toGitHub ? starts : asked).push({ address, request });
    return toGitHub ? github() : ampm(address);
  });
  const given = [];
  worker.scheduled({ cron: "*/5 * * * *" }, env, { waitUntil: (promise) => given.push(promise) });
  assert.equal(given.length, 1, "Cloudflare only sees what waitUntil is given");
  const [outcome] = await Promise.allSettled(given);
  return { asked, starts, outcome };
}

/** What the timer passed on to GitHub, one line per address. */
const passedOn = ({ starts }) => JSON.parse(starts[0].request.body).inputs.cloudflare.split("\n");

test("starts the uptime workflow on main", async (t) => {
  const { starts, outcome } = await run(t, { GITHUB_TOKEN: "test-token" });

  assert.equal(outcome.status, "fulfilled");
  assert.equal(starts.length, 1);
  const [{ address, request }] = starts;
  assert.equal(request.method, "POST");
  assert.equal(request.headers.Authorization, "Bearer test-token");
  assert.ok(request.headers["User-Agent"]);
  const { ref, inputs } = JSON.parse(request.body);
  assert.equal(ref, "main");

  // The address names a workflow file by hand: a rename there must fail here, not in production.
  const file = /\/actions\/workflows\/([^/]+)\/dispatches$/.exec(address)?.[1];
  const workflow = new URL(`.github/workflows/${file}`, root);
  assert.ok(existsSync(workflow), `${file} is not a workflow of this repository`);
  // GitHub refuses the whole request when it holds an input that the workflow does not declare.
  const declared = /^ {2}workflow_dispatch:\n {4}inputs:\n((?: {6}.*\n)+)/m.exec(
    readFileSync(workflow, "utf8"),
  )?.[1];
  for (const input of Object.keys(inputs))
    assert.match(declared ?? "", new RegExp(`^ {6}${input}:`, "m"));
});

test("asks the same addresses, for the same text, as uptime-check.sh", async (t) => {
  const script = readFileSync(new URL("infra/scripts/uptime-check.sh", root), "utf8");
  const targets = [...script.matchAll(/^ {4}"(\w+)\|(https:[^|]+)\|(.*)"(?: \\)?$/gm)].map(
    ([, name, address, text]) => ({ name, address, text: text.replaceAll('\\"', '"') }),
  );
  assert.equal(targets.length, 3);

  const right = await run(
    t,
    { GITHUB_TOKEN: "test-token" },
    {
      ampm: async (address) =>
        new Response(targets.find((target) => target.address === address)?.text),
    },
  );
  assert.deepEqual(
    right.asked.map(({ address }) => address),
    targets.map(({ address }) => address),
  );
  assert.deepEqual(
    passedOn(right),
    targets.map(({ name, address }) => `up    ${name} ${address}`),
  );

  const wrong = await run(
    t,
    { GITHUB_TOKEN: "test-token" },
    { ampm: async () => new Response("a page") },
  );
  assert.deepEqual(
    passedOn(wrong).map((line) => line.startsWith("DOWN")),
    targets.map(({ text }) => text !== ""),
  );
});

test("says so, and still starts the check, when AMPM does not answer", async (t) => {
  const seen = await run(
    t,
    { GITHUB_TOKEN: "test-token" },
    {
      ampm: async (address) => {
        if (address.includes("site.")) return new Response("error code: 522", { status: 522 });
        throw new DOMException("192.0.2.1 did not answer", "TimeoutError");
      },
    },
  );

  assert.equal(seen.outcome.status, "fulfilled");
  const [website, app, api] = passedOn(seen);
  assert.match(website, /^DOWN {2}Website https:\S+: HTTP 522$/);
  assert.match(app, /^DOWN {2}App https:\S+: no answer \(TimeoutError\)$/);
  assert.match(api, /^DOWN {2}API /);
});

test("fails, with GitHub's reason and without the token, when GitHub refuses", async (t) => {
  const { outcome } = await run(
    t,
    { GITHUB_TOKEN: "test-token" },
    {
      github: async () => Response.json({ message: "Bad credentials" }, { status: 401 }),
    },
  );

  assert.equal(outcome.status, "rejected");
  assert.match(outcome.reason.message, /HTTP 401 .*Bad credentials/);
  assert.doesNotMatch(outcome.reason.message, /test-token/);
});

test("fails when GitHub cannot be reached", async (t) => {
  const { outcome } = await run(
    t,
    { GITHUB_TOKEN: "test-token" },
    {
      github: async () => {
        throw new TypeError("network down");
      },
    },
  );

  assert.equal(outcome.status, "rejected");
});

test("fails without asking anyone when the secret is missing", async (t) => {
  const { asked, starts, outcome } = await run(t, {});

  assert.equal(outcome.status, "rejected");
  assert.match(outcome.reason.message, /GITHUB_TOKEN/);
  assert.equal(asked.length + starts.length, 0);
});
