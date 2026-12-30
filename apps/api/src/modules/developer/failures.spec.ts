import { describe, expect, it } from "vitest";

import { problemLine, toFailedJobs } from "./failures.view.js";

/* The list of what failed (D-452). Every address and number here is made up. */

const at = (time: string) => new Date(`2027-01-05T${time}:00.000Z`);

describe("The jobs that failed", () => {
  it("names each job once, by its last failure, and says whether it has worked since", () => {
    const jobs = toFailedJobs({
      runs: [
        { name: "demo.restore", at: at("02:00"), times: 3, error: "the copy is gone" },
        { name: "system.disk_check", at: at("08:00"), times: 1, error: "no answer" },
      ],
      kept: [],
      worked: new Map([
        ["demo.restore", at("03:00")],
        ["system.disk_check", at("07:45")],
      ]),
    });
    expect(jobs).toEqual([
      {
        ...{ name: "system.disk_check", at: at("08:00").toISOString(), times: 1 },
        ...{ problem: "no answer", hasWorkedSince: false },
      },
      {
        ...{ name: "demo.restore", at: at("02:00").toISOString(), times: 3 },
        ...{ problem: "the copy is gone", hasWorkedSince: true },
      },
    ]);
  });

  it("takes a failure that both the job and the queue wrote down for one", () => {
    const [job, ...others] = toFailedJobs({
      runs: [{ name: "demo.restore", at: at("02:00"), times: 3, error: "the copy is gone" }],
      kept: [{ name: "demo.restore", at: at("02:01"), times: 1, error: "the copy is gone" }],
      worked: new Map(),
    });
    expect(others).toEqual([]);
    expect(job).toMatchObject({ times: 3, at: at("02:01").toISOString() });
  });

  it("knows of a job that keeps no record of its runs only what the queue says", () => {
    const kept = [{ name: "session.reap", at: at("04:00"), times: 2, error: "" }];
    expect(toFailedJobs({ runs: [], kept, worked: new Map() })).toEqual([
      {
        ...{ name: "session.reap", at: at("04:00").toISOString(), times: 2 },
        ...{ problem: null, hasWorkedSince: null },
      },
    ]);
  });
});

describe("What went wrong, as it is shown", () => {
  it("is the last line that says something, and no longer than it has to be", () => {
    expect(problemLine("\nInvalid call:\n\n  Can't reach the database server\n")).toBe(
      "Can't reach the database server",
    );
    expect(problemLine("x".repeat(900))).toHaveLength(300);
    expect(problemLine("  \n ")).toBeNull();
    expect(problemLine(null)).toBeNull();
  });

  it("holds no address, no number and no password", () => {
    expect(problemLine("550 <asha.test@example.com>: no such user")).toBe(
      "550 <[address]>: no such user",
    );
    expect(problemLine("not delivered to +91 98765 43210")).toBe("not delivered to [number]");
    expect(problemLine("connect redis://ampm:change-me@redis:6379/0")).toBe("connect [address]");
    expect(problemLine("GET https://example.com/send?key=change-me failed")).toBe(
      "GET https://example.com/send failed",
    );
  });
});
