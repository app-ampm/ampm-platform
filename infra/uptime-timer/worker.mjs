// Starts the uptime check on GitHub every five minutes (D-252): GitHub's own schedule may start late or
// never. It asks the addresses itself first and passes on what it saw, because the server refuses some of
// GitHub's machines while it is up: .github/workflows/uptime.yml raises the alert only when both networks
// get no answer (D-300). It answers no web address. Setup and what to do when it fails:
// infra/runbooks/monitoring.md, "The timer".

const START_CHECK =
  "https://api.github.com/repos/app-ampm/ampm-platform/actions/workflows/uptime.yml/dispatches";

// The same three as infra/scripts/uptime-check.sh; the test fails when the two lists differ. Not exported:
// Cloudflare takes a Worker's exports for handlers.
const TARGETS = [
  { name: "Website", address: "https://site.ampmverse.com/", text: "" },
  { name: "App", address: "https://app.ampmverse.com/", text: "" },
  { name: "API", address: "https://app.ampmverse.com/_api/health", text: '"status":"ok"' },
];

/** Asks one address once, and says in one line what it answered. GitHub's machines do the retries. */
async function ask({ name, address, text }) {
  let why = "";
  try {
    const response = await fetch(address, {
      cache: "no-store",
      headers: { "User-Agent": "ampm-uptime-timer" },
      signal: AbortSignal.timeout(20_000),
    });
    const body = await response.text();
    if (response.status !== 200) why = `HTTP ${response.status}`;
    else if (!body.includes(text)) why = "HTTP 200 without the expected text";
  } catch (error) {
    // Only the error's name: the issue is public, and a message may hold the server's address.
    why = `no answer (${error.name})`;
  }
  return why ? `DOWN  ${name} ${address}: ${why}` : `up    ${name} ${address}`;
}

async function startCheck(token) {
  if (!token) throw new Error("GITHUB_TOKEN is not set");
  const seen = await Promise.all(TARGETS.map(ask));
  const response = await fetch(START_CHECK, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      // GitHub refuses a request without one.
      "User-Agent": "ampm-uptime-timer",
      "X-GitHub-Api-Version": "2026-03-10",
    },
    body: JSON.stringify({ ref: "main", inputs: { cloudflare: seen.join("\n") } }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    const answer = (await response.text()).slice(0, 200);
    throw new Error(`GitHub did not start the uptime check: HTTP ${response.status} ${answer}`);
  }
}

export default {
  scheduled(_controller, env, ctx) {
    // Cloudflare records a run as failed only when a promise given to waitUntil fails.
    ctx.waitUntil(startCheck(env.GITHUB_TOKEN));
  },
};
