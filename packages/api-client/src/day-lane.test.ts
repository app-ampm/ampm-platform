import { onlineManager, QueryClient } from "@tanstack/react-query";
import { errors, type NewPhoneChange, type PhoneChange, type PhoneChangeAnswer } from "@ampm/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ApiClient } from "./client";
import { createDayLane, SEND_AGAIN_MS } from "./day-lane";
import { KEPT_PATIENCE_MS, type DecidedChange, type KeptDay, type KeptNews } from "./kept-answers";

/* D-413: what is done on a phone goes through one list, in order, and whoever did it hears what became of it. */

const id = (n: number) => `0192f1a0-0000-7000-8000-${String(n).padStart(12, "0")}`;
const note = (text: string): NewPhoneChange => ({
  ...{ kind: "incident_note", projectId: id(900), recordId: id(901), body: { text } },
});

let list: PhoneChange[];
let told: DecidedChange[];
let isKept: boolean;
const listeners = new Set<(news: KeptNews) => void>();
const tell = () => listeners.forEach((each) => each({ kind: "changes" }));
const day: KeptDay = {
  open: async () => null,
  signedOut: () => undefined,
  put: async (made) => {
    if (!isKept) return null;
    const n = list.length + told.length + 1;
    const change = { ...made, id: id(n), happenedAt: "2027-02-13T14:05:00.000Z" } as PhoneChange;
    list.push(change);
    tell();
    return { change, by: { id: id(800), name: "Asha" } };
  },
  waiting: async () => ({ changes: [...list], toSend: [...list], by: { id: id(800), name: "A" } }),
  decided: async (answers) => {
    told.push(...answers);
    list = list.filter((each) => !answers.some((answer) => answer.id === each.id));
    if (answers.length > 0) tell();
  },
  subscribe: (heard) => {
    listeners.add(heard);
    return () => listeners.delete(heard);
  },
};

type Decide = (change: { readonly id: string }) => Partial<PhoneChangeAnswer>;
let decide: Decide;
let sends: string[][];
const request = vi.fn(async (_path: string, options: { readonly body?: unknown }) => {
  const { changes } = options.body as { readonly changes: readonly { readonly id: string }[] };
  sends.push(changes.map((change) => change.id));
  return {
    answers: changes.map((change) => ({
      ...{ id: change.id, outcome: "applied", message: null },
      ...decide(change),
    })),
  };
});
const laneOf = () => {
  const client = { request } as unknown as ApiClient;
  return createDayLane({ client, day, queries: new QueryClient() });
};
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  [list, told, sends, isKept] = [[], [], [], true];
  decide = () => ({});
  request.mockClear();
  listeners.clear();
});
afterEach(() => {
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("a change with a signal", () => {
  it("is sent at once and taken", async () => {
    await expect(laneOf().make(note("One"))).resolves.toEqual({ isWaiting: false });
    expect(request).toHaveBeenCalledWith("/day-phone/changes", expect.anything());
    expect(told).toMatchObject([{ id: id(1), outcome: "applied", isTold: true }]);
  });

  it("says why it wasn't taken to whoever is still there", async () => {
    decide = () => ({ outcome: "clashed", message: "Kabir fixed it first" });
    await expect(laneOf().make(note("One"))).rejects.toMatchObject({
      ...{ code: "conflict", message: "Kabir fixed it first" },
    });
    expect(list).toEqual([]);
  });

  it("goes the ordinary way where the phone doesn't keep its wedding", async () => {
    isKept = false;
    await expect(laneOf().make(note("One"))).resolves.toBeNull();
    expect(request).not.toHaveBeenCalled();
  });

  it("waits when AMPM doesn't answer in time, and is told of later", async () => {
    let answer = (_: unknown): void => undefined;
    request.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve as never)));
    const lane = laneOf();
    const asked = lane.make(note("One"));
    await vi.advanceTimersByTimeAsync(KEPT_PATIENCE_MS);
    await expect(asked).resolves.toEqual({ isWaiting: true });
    answer({ answers: [{ id: id(1), outcome: "refused", message: "Not yours" }] });
    await settle();
    expect(told).toMatchObject([{ outcome: "refused", message: "Not yours", isTold: false }]);
  });
});

describe("what waits", () => {
  it("is sent in the order it was made, in batches, once there is a signal", async () => {
    const lane = laneOf();
    const stop = lane.start();
    onlineManager.setOnline(false);
    for (let n = 1; n <= 23; n += 1) {
      await expect(lane.make(note(`Note ${n}`))).resolves.toEqual({ isWaiting: true });
    }
    expect(request).not.toHaveBeenCalled();
    onlineManager.setOnline(true);
    await settle();
    expect(sends.map(({ length }) => length)).toEqual([20, 3]);
    expect(sends.flat()).toEqual(Array.from({ length: 23 }, (_, n) => id(n + 1)));
    stop();
  });

  it("goes in smaller batches when there is much to read", async () => {
    onlineManager.setOnline(false);
    const lane = laneOf();
    for (const text of ["a", "b", "c"]) await lane.make(note(text.repeat(14_000)));
    const stop = lane.start();
    onlineManager.setOnline(true);
    await settle();
    expect(sends.map(({ length }) => length)).toEqual([2, 1]);
    stop();
  });

  it("is tried again now and then after a failure, or when AMPM decided nothing", async () => {
    request.mockRejectedValueOnce(errors.network());
    const lane = laneOf();
    const stop = lane.start();
    await expect(lane.make(note("One"))).resolves.toEqual({ isWaiting: true });
    decide = () => ({ outcome: "later" });
    await vi.advanceTimersByTimeAsync(SEND_AGAIN_MS);
    expect([list.length, told]).toEqual([1, []]);
    decide = () => ({});
    await vi.advanceTimersByTimeAsync(SEND_AGAIN_MS);
    expect(list).toEqual([]);
    stop();
    list.push({ id: id(5) } as PhoneChange);
    const { length } = sends;
    await vi.advanceTimersByTimeAsync(SEND_AGAIN_MS);
    expect(sends).toHaveLength(length);
  });
});
