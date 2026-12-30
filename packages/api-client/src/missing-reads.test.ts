import { errors } from "@ampm/core";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createMissingReads } from "./missing-reads";

/* What a page asked for and didn't get, while nothing on it says so (D-464). */

describe("createMissingReads", () => {
  let queries: QueryClient;
  let reads: ReturnType<typeof createMissingReads>;
  let stop: () => void;
  const leaving: (() => void)[] = [];

  /** A page's own read, on screen until the test ends. */
  const show = (key: string, queryFn: () => Promise<unknown>) => {
    const observer = new QueryObserver(queries, { queryKey: [key], queryFn, retry: false });
    leaving.push(observer.subscribe(() => undefined));
    return observer;
  };
  const failing = () => Promise.reject(errors.internal());
  const settle = () => vi.advanceTimersByTimeAsync(700);

  beforeEach(() => {
    vi.useFakeTimers();
    queries = new QueryClient();
    reads = createMissingReads(queries);
    stop = reads.start();
    reads.at("/weddings/new");
  });
  afterEach(() => {
    leaving.splice(0).forEach((leave) => leave());
    stop();
    queries.clear();
    vi.useRealTimers();
  });

  it("knows of a list that failed, and has it read again", async () => {
    let answer: () => Promise<unknown> = failing;
    show("leads", () => answer());
    await settle();
    expect(reads.getIsMissing()).toBe(true);
    answer = () => Promise.resolve(["Asha"]);
    reads.readAgain();
    await settle();
    expect(reads.getIsMissing()).toBe(false);
    expect(queries.getQueryData(["leads"])).toEqual(["Asha"]);
  });

  it("leaves out what the page says itself, for as long as it does", async () => {
    const observer = show("leads", failing);
    await vi.advanceTimersByTimeAsync(100);
    const untell = reads.tell(observer.getCurrentResult().error);
    await settle();
    expect(reads.getIsMissing()).toBe(false);
    untell();
    await settle();
    expect(reads.getIsMissing()).toBe(true);
  });

  it("takes a refusal for what isn't there, and an old answer for an answer", async () => {
    show("budget", () => Promise.reject(errors.forbidden()));
    queries.setQueryData(["tasks"], []);
    show("tasks", failing);
    await settle();
    expect(reads.getIsMissing()).toBe(false);
  });

  it("says it on the page that asked, and on another only once that asks too", async () => {
    show("leads", failing);
    await settle();
    reads.at("/tasks");
    expect(reads.getIsMissing()).toBe(false);
    reads.at("/weddings/new");
    expect(reads.getIsMissing()).toBe(true);
    reads.at("/leads");
    show("leads", failing);
    await settle();
    expect(reads.getIsMissing()).toBe(true);
  });
});
