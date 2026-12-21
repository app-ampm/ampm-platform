import { describe, expect, it } from "vitest";

import { errorReport, errorReportOf } from "./error-reports";

const CONTEXT = { source: "app", scope: "screen", platform: "web" } as const;

describe("errorReportOf (D-254)", () => {
  it("tells the error's name, scrubbed message, stack and path, within the schema's limits", () => {
    const error = new TypeError(`No match for asha@example.com ${"long ".repeat(200)}`);
    const report = errorReportOf(error, { ...CONTEXT, path: "/reset-password?token=abc#x" });
    expect(errorReport.parse(report)).toEqual(report);
    expect(report).toMatchObject({ name: "TypeError", path: "/reset-password", platform: "web" });
    expect(report.message).toMatch(/^No match for \[email\] long/);
    expect(report.message).toHaveLength(500);
    expect(report.stack).toContain("error-reports.test");
    expect(report.stack).not.toContain("asha@example.com");
  });

  it("tells a thrown value that is not an Error by its type only", () => {
    const report = errorReportOf({ email: "asha@example.com" }, CONTEXT);
    expect(report).toEqual({ ...CONTEXT, name: "Thrown object", message: "Not an Error" });
  });

  it("keeps Next's digest", () => {
    const error = Object.assign(new Error("Server Components"), { digest: "2417362903" });
    expect(errorReportOf(error, { source: "site", scope: "page" }).digest).toBe("2417362903");
  });

  it("refuses a report with anything else in it", () => {
    const report = errorReportOf(new Error("x"), CONTEXT);
    expect(errorReport.safeParse({ ...report, props: {} }).success).toBe(false);
  });
});
