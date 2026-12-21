// node --test infra/uptime-timer/worker.test.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import worker from "./worker.mjs";

/** Runs the timer once as Cloudflare does, with GitHub's answer stubbed. */
async function run(t, env, answer) {
  const github = t.mock.method(globalThis, "fetch", answer);
  const given = [];
  worker.scheduled({ cron: "*/5 * * * *" }, env, { waitUntil: (promise) => given.push(promise) });
  assert.equal(given.length, 1, "Cloudflare only sees what waitUntil is given");
  const [outcome] = await Promise.allSettled(given);
  return { github, outcome };
}

test("starts the uptime workflow on main", async (t) => {
  const { github, outcome } = await run(t, { GITHUB_TOKEN: "test-token" }, async () =>
    Response.json({ workflow_run_id: 1 }),
  );

  assert.equal(outcome.status, "fulfilled");
  assert.equal(github.mock.callCount(), 1);
  const [address, request] = github.mock.calls[0].arguments;
  assert.equal(request.method, "POST");
  assert.equal(request.headers.Authorization, "Bearer test-token");
  assert.ok(request.headers["User-Agent"]);
  assert.deepEqual(JSON.parse(request.body), { ref: "main" });

  // The address names a workflow file by hand: a rename there must fail here, not in production.
  const file = /\/actions\/workflows\/([^/]+)\/dispatches$/.exec(address)?.[1];
  const workflow = new URL(`../../.github/workflows/${file}`, import.meta.url);
  assert.ok(existsSync(workflow), `${file} is not a workflow of this repository`);
  assert.match(readFileSync(workflow, "utf8"), /^ {2}workflow_dispatch:/m);
});

test("fails, with GitHub's reason and without the token, when GitHub refuses", async (t) => {
  const { outcome } = await run(t, { GITHUB_TOKEN: "test-token" }, async () =>
    Response.json({ message: "Bad credentials" }, { status: 401 }),
  );

  assert.equal(outcome.status, "rejected");
  assert.match(outcome.reason.message, /HTTP 401 .*Bad credentials/);
  assert.doesNotMatch(outcome.reason.message, /test-token/);
});

test("fails when GitHub cannot be reached", async (t) => {
  const { outcome } = await run(t, { GITHUB_TOKEN: "test-token" }, async () => {
    throw new TypeError("network down");
  });

  assert.equal(outcome.status, "rejected");
});

test("fails without asking GitHub when the secret is missing", async (t) => {
  const { github, outcome } = await run(t, {}, async () => Response.json({}));

  assert.equal(outcome.status, "rejected");
  assert.match(outcome.reason.message, /GITHUB_TOKEN/);
  assert.equal(github.mock.callCount(), 0);
});
