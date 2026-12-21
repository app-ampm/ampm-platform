// Starts the uptime check on GitHub every five minutes (D-252). GitHub's own schedule may start late or
// never, so this Cloudflare Worker asks for the run and .github/workflows/uptime.yml does the checking.
// It answers no web address. Setup and what to do when it fails: infra/runbooks/monitoring.md, "The timer".

const START_CHECK =
  "https://api.github.com/repos/app-ampm/ampm-platform/actions/workflows/uptime.yml/dispatches";

async function startCheck(token) {
  if (!token) throw new Error("GITHUB_TOKEN is not set");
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
    body: JSON.stringify({ ref: "main" }),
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
