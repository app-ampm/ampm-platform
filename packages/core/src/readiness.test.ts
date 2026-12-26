import { describe, expect, it } from "vitest";

import { checkDueAt, isExcepted, readinessOf } from "./readiness";
import type { CheckStatus } from "./schemas/readiness";

const required = (status: CheckStatus) => ({
  status,
  isRequired: true,
  isExcepted: false,
});
const optional = (status: CheckStatus) => ({
  status,
  isRequired: false,
  isExcepted: false,
});

describe("readinessOf", () => {
  it("AC-13.3: is ready once every required check is met, whatever the optional ones say", () => {
    expect(readinessOf([required("done"), required("done")])).toBe("ready");
    expect(readinessOf([required("done"), optional("pending"), optional("blocked")])).toBe("ready");
    expect(readinessOf([optional("pending")])).toBe("ready");
  });

  it("is blocked by one required check that is stuck, before anything else", () => {
    expect(readinessOf([required("done"), required("blocked"), required("pending")])).toBe(
      "blocked",
    );
  });

  it("is under way once one is met, and not started before that or with no checks at all", () => {
    expect(readinessOf([required("done"), required("pending")])).toBe("in_progress");
    expect(readinessOf([required("pending"), optional("not_applicable")])).toBe("in_progress");
    expect(readinessOf([required("pending"), required("pending")])).toBe("not_started");
    expect(readinessOf([])).toBe("not_started");
  });
});

describe("isExcepted", () => {
  const until = "2027-02-13T13:00:00.000Z";
  const before = new Date("2027-02-13T12:59:00.000Z");

  it("AC-13.2: stands once it is allowed, until its time", () => {
    expect(isExcepted({ status: "allowed", until }, before)).toBe(true);
    expect(isExcepted({ status: "allowed", until }, new Date(until))).toBe(false);
    for (const status of ["asked", "refused", "ended"] as const) {
      expect(isExcepted({ status, until }, before), status).toBe(false);
    }
    expect(isExcepted(null, before)).toBe(false);
  });

  it("lets a function be ready with that check open or stuck, and with no other", () => {
    const excepted = { ...required("blocked"), isExcepted: true };
    expect(readinessOf([excepted, required("done")])).toBe("ready");
    expect(readinessOf([excepted, required("pending")])).toBe("in_progress");
    expect(readinessOf([excepted, required("blocked")])).toBe("blocked");
  });
});

describe("checkDueAt", () => {
  const start = { functionDate: "2027-02-13", startTime: "19:30" };

  it("counts back from the start of its function, on India's clock", () => {
    const due = checkDueAt({ dueAt: null, minutesBefore: 60 }, start);
    expect(due).toBe("2027-02-13T13:00:00.000Z");
  });

  it("counts from noon while the function has no time", () => {
    const due = checkDueAt({ dueAt: null, minutesBefore: 0 }, { ...start, startTime: null });
    expect(due).toBe("2027-02-13T06:30:00.000Z");
  });

  it("is the moment somebody chose, and nothing where nobody did", () => {
    const chosen = "2027-02-10T12:30:00.000Z";
    expect(checkDueAt({ dueAt: chosen, minutesBefore: 60 }, start)).toBe(chosen);
    expect(checkDueAt({ dueAt: null, minutesBefore: null }, start)).toBeNull();
  });
});
