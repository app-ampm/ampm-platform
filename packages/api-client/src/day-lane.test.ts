import { onlineManager, QueryClient } from "@tanstack/react-query";
import { errors, type NewPhoneChange, type PhoneChange, type PhoneChangeAnswer } from "@ampm/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createApiClient, type ApiClient } from "./client";
import { createDayLane, SEND_AGAIN_MS } from "./day-lane";
import type { DecidedChange, KeptDay, KeptNews } from "./kept-answers";
import { KEPT_PATIENCE_MS } from "./patience";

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
  standing: async () => null,
  unsent: async () => 0,
  seen: async () => undefined,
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
  photos: { put: async () => null, next: async () => null, decided: async () => undefined },
  subscribe: (heard) => {
    listeners.add(heard);
    return () => listeners.delete(heard);
  },
};

type Decide = (change: { readonly id: string }) => Partial<PhoneChangeAnswer>;
let decide: Decide;
let sends: string[][];
const answered = async (_path: string, options: { readonly body?: unknown }) => {
  const { changes } = options.body as { readonly changes: readonly { readonly id: string }[] };
  sends.push(changes.map((change) => change.id));
  return {
    answers: changes.map((change) => ({
      ...{ id: change.id, outcome: "applied", message: null },
      ...decide(change),
    })),
  };
};
const request = vi.fn(answered);
/** One as it lies on the phone from before. */
const noted = (n: number, recordId: number) =>
  ({ ...note(`Note ${n}`), id: id(n), recordId: id(recordId) }) as PhoneChange;
/** A proxy's own page: AMPM never read what was sent. */
const pageOfAProxy = async () => {
  const fetch = async () => new Response("<html>", { status: 403 });
  return createApiClient({ baseUrl: "https://api", fetch })
    .request("/", { schema: z.unknown() })
    .catch((error: unknown) => error);
};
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

  it("is sent as its owner's, so that AMPM takes none of it from anybody else", async () => {
    await laneOf().make(note("One"));
    expect(request.mock.calls[0]?.[1].body).toMatchObject({ madeBy: id(800) });
  });

  it("is sent once where the phone can't write down what became of it", async () => {
    const decided = vi.spyOn(day, "decided").mockResolvedValue(undefined);
    list.push(noted(1, 901));
    const stop = laneOf().start();
    await settle();
    expect(sends).toEqual([[id(1)]]);
    stop();
    decided.mockRestore();
  });
});

describe("a list that is refused whole", () => {
  /** Fails every request with `failing` in it. */
  const refuse = (failing: string, error: unknown) =>
    request.mockImplementation(async (path, options) => {
      const { changes } = options.body as { readonly changes: readonly { readonly id: string }[] };
      if (!changes.some((change) => change.id === failing)) return answered(path, options);
      sends.push(changes.map((change) => change.id));
      throw error;
    });
  const sendAll = async () => {
    const stop = laneOf().start();
    await settle();
    stop();
  };
  afterEach(() => request.mockImplementation(answered));

  it("goes one by one, and only the one it was about isn't taken", async () => {
    list.push(noted(1, 901), noted(2, 902), noted(3, 903));
    refuse(id(2), errors.validation([{ path: "changes.1.id", message: "Not an id" }]));
    await sendAll();
    expect(sends).toEqual([[id(1), id(2), id(3)], [id(1)], [id(2)], [id(3)]]);
    expect(told.map(({ outcome }) => outcome)).toEqual(["applied", "refused", "applied"]);
    expect(told[1]).toMatchObject({ message: /couldn’t read this/, isTold: false });
  });

  it("keeps what something on the way won't let through, with what follows on it, and sends the rest", async () => {
    list.push(noted(1, 901), noted(2, 902), noted(3, 901));
    refuse(id(1), await pageOfAProxy());
    await sendAll();
    expect(told.map((each) => each.id)).toEqual([id(2)]);
    expect(list.map((each) => each.id)).toEqual([id(1), id(3)]);
  });

  it("waits as it is when nothing gets through, when nobody is signed in, or while it is switched off", async () => {
    const all = Array.from({ length: 9 }, (_, n) => noted(n + 1, 900 + n));
    const page = await pageOfAProxy();
    const failures = [page, errors.unauthenticated(), errors.notFound(), errors.rateLimited()];
    const asked: number[] = [];
    for (const failure of failures) {
      [list, sends] = [[...all], []];
      request.mockImplementation(async (_path, options) => {
        sends.push(Object.keys(options.body as object));
        throw failure;
      });
      await sendAll();
      asked.push(sends.length);
    }
    expect(asked).toEqual([4, 1, 1, 1]);
    expect(told).toEqual([]);
  });
});
