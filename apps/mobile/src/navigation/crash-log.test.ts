import { createMemoryLogger } from "@ampm/core";

import { logCrash } from "./crash-log";

const reporter = { report: jest.fn() };

describe("logCrash", () => {
  it("logs where the crash was caught with the error's name and message, nothing more, and reports it", () => {
    const { logger, entries } = createMemoryLogger();
    const error = new TypeError("Cannot read properties of undefined");
    logCrash("screen", error, logger, reporter);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      level: "error",
      event: "ui.crash",
      fields: {
        scope: "screen",
        name: "TypeError",
        message: "Cannot read properties of undefined",
      },
    });
    expect(Object.keys(entries[0]?.fields ?? {})).toEqual(["scope", "name", "message"]);
    expect(reporter.report).toHaveBeenCalledWith("screen", error);
  });
});
