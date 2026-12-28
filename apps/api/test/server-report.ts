import type { ServerReport } from "@ampm/core";

const version = (letter: string) => ({
  commit: letter.repeat(40),
  subject: `change ${letter}`,
  committedAt: "2027-01-01T00:00:00.000Z",
  pull: 12,
});
/** What the helper on the server would write: one change that is not live. Synthetic. */
export const REPORT: ServerReport = {
  server: version("a"),
  portal: version("a"),
  previous: version("9"),
  latest: version("b"),
  checks: "passed",
  waiting: [version("b")],
  waitingCount: 1,
  weddingLive: null,
  freeDiskGb: 30,
  parts: [{ part: "server", version: version("a"), state: "running", since: null }],
  releases: [{ version: version("a"), kind: "release", at: "2027-01-02T00:00:00.000Z" }],
  databaseChanges: { coming: 1, sincePrevious: 0 },
  github: {
    repository: "synthetic/app",
    branch: "main",
    fetchedAt: "2027-01-02T00:00:00.000Z",
    tests: [{ name: "ci-ok", state: "passed", seconds: 2, url: "https://github.com/synthetic" }],
    changes: [{ ...version("b"), phones: "update" }],
    pulls: null,
  },
};
