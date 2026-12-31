import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CONNECTION_CHECK_MS, CONNECTION_DOUBT_MS, createConnectionWatch } from "./connection";

/* When the app may say "No signal": a phone's system does not tell it, so it asks AMPM itself. */

const noAnswer = () => Promise.reject(new TypeError("Failed to fetch"));
/** Past the moment the watch waits before it asks. */
const settle = () => vi.advanceTimersByTimeAsync(CONNECTION_DOUBT_MS);

describe("createConnectionWatch", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    onlineManager.setOnline(true);
    vi.useRealTimers();
  });

  it("asks AMPM itself before it says there is no signal", async () => {
    const ask = vi.fn(noAnswer);
    const watch = createConnectionWatch(ask);
    watch.heard(false);
    expect(onlineManager.isOnline()).toBe(true);
    await settle();
    expect(onlineManager.isOnline()).toBe(false);
    watch.stop();
  });

  it("says nothing when only that one request had trouble", async () => {
    const ask = vi.fn(() => Promise.resolve());
    createConnectionWatch(ask).heard(false);
    await settle();
    await vi.advanceTimersByTimeAsync(CONNECTION_CHECK_MS * 3);
    expect(onlineManager.isOnline()).toBe(true);
    expect(ask).toHaveBeenCalledOnce();
  });

  it("takes a question that never comes back for no answer (D-463)", async () => {
    const watch = createConnectionWatch(() => new Promise(() => undefined));
    watch.heard(false);
    await settle();
    await vi.advanceTimersByTimeAsync(9_000);
    expect(onlineManager.isOnline()).toBe(true);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(onlineManager.isOnline()).toBe(false);
    watch.stop();
  });

  it("goes on asking until AMPM answers, then says so and stops", async () => {
    const ask = vi.fn<() => Promise<unknown>>(noAnswer);
    createConnectionWatch(ask).heard(false);
    await settle();
    await vi.advanceTimersByTimeAsync(CONNECTION_CHECK_MS * 2);
    expect(ask).toHaveBeenCalledTimes(3);
    expect(onlineManager.isOnline()).toBe(false);
    ask.mockImplementation(() => Promise.resolve());
    await vi.advanceTimersByTimeAsync(CONNECTION_CHECK_MS);
    expect(onlineManager.isOnline()).toBe(true);
    await vi.advanceTimersByTimeAsync(CONNECTION_CHECK_MS * 3);
    expect(ask).toHaveBeenCalledTimes(4);
  });

  it("is back at once when any request is answered, with no wait for its own question", async () => {
    const ask = vi.fn(noAnswer);
    const watch = createConnectionWatch(ask);
    watch.heard(false);
    await settle();
    expect(onlineManager.isOnline()).toBe(false);
    watch.heard(true);
    expect(onlineManager.isOnline()).toBe(true);
    await vi.advanceTimersByTimeAsync(CONNECTION_CHECK_MS * 3);
    expect(ask).toHaveBeenCalledOnce();
  });

  it("takes AMPM's answer over a browser that thinks it is offline", () => {
    onlineManager.setOnline(false);
    createConnectionWatch(vi.fn(noAnswer)).heard(true);
    expect(onlineManager.isOnline()).toBe(true);
  });

  it("asks once however many requests went unanswered", async () => {
    const ask = vi.fn(noAnswer);
    const watch = createConnectionWatch(ask);
    watch.heard(false);
    watch.heard(false);
    await settle();
    watch.heard(false);
    await settle();
    expect(ask).toHaveBeenCalledOnce();
    watch.stop();
  });

  it("stops with the app, and takes the next doubt afresh", async () => {
    const ask = vi.fn(noAnswer);
    const watch = createConnectionWatch(ask);
    watch.heard(false);
    await settle();
    watch.stop();
    expect(onlineManager.isOnline()).toBe(true);
    await vi.advanceTimersByTimeAsync(CONNECTION_CHECK_MS * 3);
    expect(ask).toHaveBeenCalledOnce();
    watch.heard(false);
    await settle();
    expect(ask).toHaveBeenCalledTimes(2);
    watch.stop();
  });

  it("asks nothing for a page being left, which takes its requests with it", async () => {
    const ask = vi.fn(noAnswer);
    const watch = createConnectionWatch(ask);
    watch.heard(false);
    watch.stop();
    await settle();
    expect(ask).not.toHaveBeenCalled();
  });

  it("takes no answer that comes after it was stopped", async () => {
    let refuse: () => void = () => undefined;
    const watch = createConnectionWatch(
      () => new Promise((_, reject) => (refuse = () => reject(new TypeError("Failed to fetch")))),
    );
    watch.heard(false);
    await settle();
    watch.stop();
    refuse();
    await settle();
    expect(onlineManager.isOnline()).toBe(true);
  });
});
