import { readFileSync } from "node:fs";

import { serverReport, updateJobKind, UPDATE_STEPS } from "@ampm/core";
import { describe, expect, it } from "vitest";

const HELPER = new URL("../../../../../deploy/update_helper/", import.meta.url);
const read = (file: string) => readFileSync(new URL(file, HELPER), "utf8");

/*
 * The page and the helper on the server (deploy/update_helper, D-437) are written in two languages and meet in the
 * database. The helper's own tests hold its report against the same sample.
 */
describe("the helper and the page speak of the same things", () => {
  it("a report", () => {
    const sample: unknown = JSON.parse(read("tests/report.sample.json"));
    expect(serverReport.parse(sample)).toEqual(sample);
    expect(Object.keys(serverReport.shape).toSorted()).toEqual(
      Object.keys(sample as object).toSorted(),
    );
  });

  it("the four jobs and their steps", () => {
    const jobs = read("jobs.py");
    for (const kind of updateJobKind.options) {
      expect(jobs).toContain(`"${kind}": ${kind}`);
      const [, ...steps] = UPDATE_STEPS[kind];
      for (const step of steps) expect(jobs).toContain(`step("${step}")`);
    }
  });
});
