import type { NewPhoneChange } from "@ampm/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCheckGuestsIn } from "./use-check-ins";
import {
  useGiveIncident,
  useMoveIncident,
  useNoteIncident,
  useReportIncident,
} from "./use-incidents";
import { useMarkCheck } from "./use-readiness";
import { useMarkDuty } from "./use-roster";
import { useMoveCue, useShiftCues } from "./use-run-of-show";
import { useMoveTask } from "./use-tasks";
import { useMarkArrived } from "./use-travel";

/* D-413: on a phone that keeps the wedding, what is done on its day goes through the phone's own list, as it stood. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000a0001";
const ONE = "0192f1a0-0000-7000-8000-0000000c0001";
const HOLDER = { userId: null, name: "The hotel", phone: null };

const seen = vi.hoisted(() => ({
  options: null as unknown,
  shown: undefined as unknown,
  lists: [] as unknown[],
  answer: null as object | null,
  set: vi.fn(),
  change: vi.fn(async (_made: unknown): Promise<object | null> => null),
  request: vi.fn(async (_path: string, _options: object) => ({ journeys: [] })),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({}),
  useMutation: (options: unknown) => {
    seen.options = options;
    return {};
  },
  useQueryClient: () => ({
    getQueryData: () => seen.shown,
    getQueriesData: () => seen.lists.map((list) => [[], list]),
    setQueryData: seen.set,
    setQueriesData: () => undefined,
    cancelQueries: async () => undefined,
    invalidateQueries: () => undefined,
    removeQueries: () => undefined,
  }),
}));
vi.mock("../provider", () => ({
  useApiClient: () => ({ request: seen.request, change: seen.change }),
}));

interface Options {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
}
function useOptionsOf(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

beforeEach(() => {
  vi.clearAllMocks();
  seen.change.mockResolvedValue({ isWaiting: true });
  seen.lists = [];
});

const of = { projectId: WEDDING, recordId: ONE };
const report = {
  ...{ functionId: null, category: "venue", severity: "high" },
  ...{ title: "The lights went out", description: null, holder: null },
};
const incidents = { incidents: [{ id: ONE, status: "assigned", holder: HOLDER }] };
const task = { id: ONE, status: "in_progress", wedding: { id: WEDDING, name: "Rhea & Aarav" } };

describe("what a phone's list is given", () => {
  it.each<[string, () => unknown, unknown, unknown, NewPhoneChange]>([
    [
      "a check, with where it stood",
      () => useMarkCheck(WEDDING),
      { functions: [{ checks: null }, { checks: [{ id: ONE, status: "blocked" }] }] },
      { checkId: ONE, mark: { status: "done", version: 4 } },
      { kind: "check_mark", ...of, seen: "blocked", body: { status: "done", blockedReason: null } },
    ],
    [
      "a cue",
      () => useMoveCue(WEDDING),
      { functions: [{ cues: null }, { cues: [{ id: ONE, status: "pending" }] }] },
      { cueId: ONE, move: { status: "skipped", skipReason: "It rains", version: 1 } },
      {
        ...{ kind: "cue_move", ...of, seen: "pending" },
        body: { status: "skipped", skipReason: "It rains" },
      },
    ],
    [
      "the times from a cue on, held to when it began (D-420)",
      () => useShiftCues(WEDDING),
      { functions: [{ cues: [{ id: ONE, startsAt: "2027-02-13T15:30:00.000Z" }] }] },
      { functionId: WEDDING, shift: { minutes: 5, fromCueId: ONE } },
      {
        ...{ kind: "cues_shift", ...of, seen: "2027-02-13T15:30:00.000Z" },
        body: { functionId: WEDDING, minutes: 5 },
      },
    ],
    [
      "somebody on duty",
      () => useMarkDuty(WEDDING),
      undefined,
      { shift: { id: ONE, status: "confirmed", version: 3 }, status: "on_duty" },
      { kind: "shift_move", ...of, seen: "confirmed", body: { status: "on_duty" } },
    ],
    [
      "a report",
      () => useReportIncident(WEDDING),
      undefined,
      report,
      { kind: "incident_report", projectId: WEDDING, body: report } as NewPhoneChange,
    ],
    [
      "a note",
      () => useNoteIncident(WEDDING),
      undefined,
      { incidentId: ONE, note: { text: "Half the hall" } },
      { kind: "incident_note", ...of, body: { text: "Half the hall" } },
    ],
    [
      "a move of an incident",
      () => useMoveIncident(WEDDING),
      incidents,
      { incidentId: ONE, move: { status: "in_progress", text: null, version: 2 } },
      {
        ...{ kind: "incident_move", ...of, seen: "assigned" },
        body: { status: "in_progress", text: null },
      },
    ],
    [
      "whom an incident goes to",
      () => useGiveIncident(WEDDING),
      incidents,
      { incidentId: ONE, give: { holder: { userId: ONE }, nextCheckAt: null, version: 2 } },
      {
        ...{ kind: "incident_give", ...of, seen: HOLDER },
        body: { holder: { userId: ONE }, nextCheckAt: null },
      },
    ],
    [
      "a task from its own page",
      () => useMoveTask(),
      task,
      { taskId: ONE, status: "completed" },
      { kind: "task_move", ...of, seen: "in_progress", body: { status: "completed" } },
    ],
    [
      "an arrival",
      () => useMarkArrived(WEDDING),
      undefined,
      { journeyId: ONE, isHere: true },
      { kind: "arrival_mark", ...of, body: { isHere: true } },
    ],
    [
      "guests at a function",
      () => useCheckGuestsIn(WEDDING),
      undefined,
      { functionId: ONE, guestIds: [WEDDING], isIn: true },
      { kind: "guests_in", ...of, body: { guestIds: [WEDDING], isIn: true } },
    ],
  ])("is %s", async (_name, useHook, shown, given, made) => {
    seen.shown = shown;
    const { mutationFn, onSuccess } = useOptionsOf(useHook);
    const answer = await mutationFn(given);
    expect(answer).toEqual({ isWaiting: true });
    expect(seen.change).toHaveBeenCalledWith(made);
    expect(seen.request).not.toHaveBeenCalled();
    // It is on the page already; what the list answers isn't AMPM's.
    onSuccess(answer);
    expect(seen.set).not.toHaveBeenCalled();
  });

  it("is a task from a list too, but none of AMPM's own", async () => {
    seen.shown = undefined;
    seen.lists = [undefined, { pages: [{ items: [task] }] }];
    const { mutationFn } = useOptionsOf(() => useMoveTask());
    await mutationFn({ taskId: ONE, status: "blocked", blockedReason: "No car" });
    const body = { status: "blocked", blockedReason: "No car" };
    expect(seen.change).toHaveBeenCalledWith({
      ...{ kind: "task_move", ...of, seen: "in_progress", body },
    });
    seen.lists = [{ pages: [{ items: [{ ...task, wedding: null }] }] }];
    await mutationFn({ taskId: ONE, status: "completed" });
    expect(seen.change).toHaveBeenCalledTimes(1);
    expect(seen.request).toHaveBeenCalledTimes(1);
  });

  it("is nothing for a wedding the phone doesn't keep, or a record the page doesn't show", async () => {
    seen.change.mockResolvedValue(null);
    const { mutationFn } = useOptionsOf(() => useMarkArrived(WEDDING));
    await mutationFn({ journeyId: ONE, isHere: true });
    seen.shown = { functions: [] };
    const mark = { checkId: ONE, mark: { status: "done", version: 1 } };
    await useOptionsOf(() => useMarkCheck(WEDDING)).mutationFn(mark);
    expect(seen.change).toHaveBeenCalledTimes(1);
    expect(seen.request).toHaveBeenCalledTimes(2);
  });
});
