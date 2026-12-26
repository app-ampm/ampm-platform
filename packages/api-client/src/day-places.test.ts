import { QueryClient, type InfiniteData } from "@tanstack/react-query";
import type { PhoneChange, TaskList, WeddingIncidents } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import { answerWith, readAgainAfter, showChange } from "./day-places";
import { incidentsKey, taskKey } from "./hooks/wedding-keys";

const id = (n: number) => `0192f1a0-0000-7000-8000-00000000000${n}`;
const AT = "2027-02-13T14:05:00.000Z";
const ASHA = { id: id(1), name: "Asha" };
const OF = `/projects-admin/weddings/${id(8)}`;
const made = { projectId: id(8), happenedAt: AT };

const report: PhoneChange = {
  ...{ ...made, id: id(3), kind: "incident_report" },
  body: {
    ...{ functionId: null, category: "venue", severity: "high" },
    ...{ title: "The lights went out", description: null, holder: null },
  },
};
const finish: PhoneChange = {
  ...{ ...made, id: id(4), kind: "task_move", recordId: id(5), seen: "in_progress" },
  body: { status: "completed" },
};
const NONE: WeddingIncidents = { people: [], functions: [], incidents: [], seniors: [] };
const TASK = {
  ...{ id: id(5), title: "Ring the caterer", status: "in_progress", priority: "normal" },
  ...{ dueDate: null, dueTime: null, owner: ASHA, isUnattended: false, createdById: null },
  ...{ wedding: { id: id(8), name: "Rhea & Aarav" }, function: null, waitingFor: 0 },
  ...{ steps: { done: 0, total: 0 }, blockedReason: null, closedAt: null },
} as const;
const list = { items: [TASK], nextCursor: null } as unknown as TaskList;

describe("what an address answers while changes wait (D-413)", () => {
  const waiting = { changes: [report, finish], by: ASHA };

  it("has them on it, each where it belongs", () => {
    const incidents = answerWith(`${OF}/incidents`, NONE, waiting);
    expect(incidents).toMatchObject({ incidents: [{ id: id(3), reportedBy: ASHA }] });
    const tasks = answerWith("/tasks?who=mine", list, waiting);
    expect(tasks).toMatchObject({ items: [{ status: "completed", closedAt: AT }] });
  });

  it("is as it came for another wedding, any other address, and a shape nobody knows", () => {
    const other = `/projects-admin/weddings/${id(7)}/incidents`;
    expect(answerWith(other, NONE, waiting)).toBe(NONE);
    expect(answerWith(`${OF}/roster`, NONE, waiting)).toBe(NONE);
    const odd = { incidents: "none" };
    expect(answerWith(`${OF}/incidents`, odd, waiting)).toBe(odd);
  });
});

describe("the pages that are open", () => {
  it("show a change at once, and read again once each when AMPM has it", () => {
    const queries = new QueryClient();
    const lists: InfiniteData<TaskList> = { pages: [list], pageParams: [undefined] };
    queries.setQueryData(incidentsKey(id(8)), NONE);
    queries.setQueryData(["tasks", "list", {}], lists);
    showChange(queries, report, ASHA);
    showChange(queries, finish, ASHA);
    expect(queries.getQueryData(incidentsKey(id(8)))).toMatchObject({ incidents: [{ id: id(3) }] });
    expect(queries.getQueryData(["tasks", "list", {}])).toMatchObject({
      pages: [{ items: [{ status: "completed" }] }],
    });
    // A page nobody opened isn't made up.
    expect(queries.getQueryData(taskKey(id(5)))).toBeUndefined();
    const again = vi.spyOn(queries, "invalidateQueries");
    readAgainAfter(queries, [report, report, finish]);
    expect(again.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ...[incidentsKey(id(8)), ["tasks"]],
    ]);
  });
});
