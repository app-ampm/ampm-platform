import type { PhoneChange } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { nameIn, readAt } from "./day-names";

const id = (n: number) => `0192f1a0-0000-7000-8000-00000000000${n}`;
const OF = `/projects-admin/weddings/${id(8)}`;
const change = (kind: PhoneChange["kind"], extra: object = {}) =>
  ({ id: id(1), projectId: id(8), recordId: id(2), kind, ...extra }) as PhoneChange;

describe("where a change shows on what a phone keeps (D-413)", () => {
  it.each([
    ["check_mark", `${OF}/readiness`],
    ["cue_move", `${OF}/run-of-show`],
    ["cues_shift", `${OF}/run-of-show`],
    ["shift_move", `${OF}/roster`],
    ["incident_report", `${OF}/incidents`],
    ["incident_note", `${OF}/incidents`],
    ["incident_move", `${OF}/incidents`],
    ["incident_give", `${OF}/incidents`],
    ["arrival_mark", `${OF}/travel`],
    ["guests_in", `${OF}/check-ins`],
    ["task_move", `/tasks/${id(2)}`],
  ] as const)("%s", (kind, path) => {
    expect(readAt(change(kind))).toBe(path);
  });
});

describe("what a change is of", () => {
  it("is what it reports itself, whatever was read", () => {
    const report = change("incident_report", { body: { title: "The lights went out" } });
    expect(nameIn(report, undefined)).toBe("The lights went out");
  });

  it("is unknown where the page was never read, or has something else on it", () => {
    for (const kind of [
      ...(["check_mark", "cue_move", "cues_shift"] as const),
      ...(["shift_move", "arrival_mark", "guests_in", "task_move"] as const),
    ]) {
      expect(nameIn(change(kind), undefined)).toBeNull();
      expect(nameIn(change(kind), { functions: "none" })).toBeNull();
    }
  });
});
