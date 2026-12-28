import { describe, expect, it } from "vitest";

import {
  isUpToDate,
  startUpdateJob,
  UPDATE_STEPS,
  updateJobKind,
  updateRefusal,
  type RefusalFacts,
  type UpdateJob,
} from "./server-updates";
import { serverReport, type ServerReport, type VersionInfo } from "./server-report";

const version = (letter: string): VersionInfo => ({
  commit: letter.repeat(40),
  subject: `change ${letter}`,
  committedAt: "2027-01-01T00:00:00.000Z",
  pull: null,
});

const REPORT: ServerReport = {
  server: version("a"),
  portal: version("a"),
  previous: version("9"),
  latest: version("b"),
  checks: "passed",
  waiting: [version("b")],
  waitingCount: 1,
  weddingLive: null,
  freeDiskGb: 30,
  parts: [],
  releases: [],
  databaseChanges: { coming: null, sincePrevious: null },
  github: null,
};
const facts = (report: Partial<ServerReport> = {}, more: Partial<RefusalFacts> = {}) => ({
  isHelperHere: true,
  current: null,
  report: { ...REPORT, ...report },
  ...more,
});

describe("what speaks against an update (D-437)", () => {
  it("lets the latest version go live once its tests passed", () => {
    expect(updateRefusal("release", facts())).toBeNull();
  });

  it("says which thing it is", () => {
    const why = (report: Partial<ServerReport>) => updateRefusal("release", facts(report));
    expect(why({ latest: null })).toBe("not_known");
    expect(why({ server: version("b"), portal: version("b") })).toBe("up_to_date");
    expect(why({ checks: "running" })).toBe("checks_running");
    expect(why({ checks: "failed" })).toBe("checks_failed");
    expect(why({ checks: "unknown" })).toBe("checks_unknown");
    expect(why({ weddingLive: "Until 3 Jan" })).toBe("wedding_live");
    expect(why({ freeDiskGb: 4 })).toBe("no_room");
  });

  it("does not take what it could not find out for a no", () => {
    expect(updateRefusal("release", facts({ freeDiskGb: null, portal: null }))).toBeNull();
  });

  it("starts nothing without the helper, beside another job, or before the first report", () => {
    const current = { id: "x" } as unknown as UpdateJob;
    for (const kind of updateJobKind.options) {
      expect(updateRefusal(kind, facts({}, { isHelperHere: false }))).toBe("no_helper");
      expect(updateRefusal(kind, facts({}, { current }))).toBe("busy");
      expect(updateRefusal(kind, facts({}, { report: null }))).toBe("not_known");
    }
  });

  it("goes back only where something was kept, and sends phones only what the server runs", () => {
    expect(updateRefusal("roll_back", facts())).toBeNull();
    expect(updateRefusal("roll_back", facts({ previous: null }))).toBe("nothing_before");
    expect(updateRefusal("app_update", facts({ checks: "failed" }))).toBeNull();
    expect(updateRefusal("app_build", facts({ server: null }))).toBe("not_known");
  });

  it("holds the phones back during a wedding as well, but never the way back (T-14)", () => {
    const during = facts({ weddingLive: "Until 3 Jan" });
    expect(updateRefusal("app_update", during)).toBe("wedding_live");
    expect(updateRefusal("app_build", during)).toBe("wedding_live");
    expect(updateRefusal("roll_back", during)).toBeNull();
  });

  it("is up to date when the server and the portal both are", () => {
    expect(isUpToDate({ ...REPORT, server: version("b") })).toBe(false);
    expect(isUpToDate({ ...REPORT, server: version("b"), portal: version("b") })).toBe(true);
    expect(isUpToDate({ ...REPORT, latest: null })).toBe(false);
  });
});

describe("what may be asked for", () => {
  it("is one of four jobs, a release by its whole version", () => {
    expect(startUpdateJob.safeParse({ kind: "release", commit: "b".repeat(40) }).success).toBe(
      true,
    );
    expect(startUpdateJob.safeParse({ kind: "release", commit: "main" }).success).toBe(false);
    expect(startUpdateJob.safeParse({ kind: "restart" }).success).toBe(false);
    expect(startUpdateJob.safeParse({ kind: "roll_back", code: "123456" }).success).toBe(true);
    expect(startUpdateJob.safeParse({ kind: "roll_back", code: "12345" }).success).toBe(false);
    expect(startUpdateJob.safeParse({ kind: "app_update", message: " " }).success).toBe(false);
  });

  it("starts each with a look", () => {
    for (const kind of updateJobKind.options) expect(UPDATE_STEPS[kind][0]).toBe("checking");
  });
});

describe("a report of the helper from before the page showed its whole state (D-440)", () => {
  it("still says what runs, and what it lacks is not known", () => {
    const { parts, releases, databaseChanges, github, ...older } = REPORT;
    const { pull, ...server } = version("a");
    expect(serverReport.parse({ ...older, server })).toEqual({
      ...{ ...REPORT, server: { ...server, pull } },
      ...{ parts, releases, databaseChanges, github },
    });
  });

  it("opens nothing but an https address", () => {
    const test = { name: "ci-ok", state: "passed", seconds: 2, url: "javascript:alert(1)" };
    const github = { repository: "a/b", branch: "main", fetchedAt: null, changes: [], pulls: null };
    const read = (url: string) =>
      serverReport.safeParse({ ...REPORT, github: { ...github, tests: [{ ...test, url }] } });
    expect(read(test.url).success).toBe(false);
    expect(read("https://github.com/a/b/actions/runs/7/job/70").success).toBe(true);
  });
});
