import { describe, expect, it, vi } from "vitest";

import { SharedCache } from "./shared-cache.js";

const FIVE_MINUTES = 5 * 60 * 1000;

/** A cache on a clock of its own, and what it tells the others. */
function opened({ mayKeep = true } = {}) {
  const clock = { now: 1_000, mayKeep };
  const told = vi.fn();
  const cache = new SharedCache<string>(
    told,
    () => clock.mayKeep,
    undefined,
    () => clock.now,
  );
  let reads = 0;
  /** What a read finds: its own number, so a kept value is told from a new one. */
  const read = (key: string, until?: Date) =>
    cache.through(key, () => Promise.resolve({ value: `${key}-${(reads += 1)}`, until }));
  return { cache, clock, told, read };
}

describe("SharedCache", () => {
  it("keeps a value for five minutes and no longer (permission-matrix §1)", async () => {
    const { clock, read } = opened();
    expect(await read("a")).toBe("a-1");
    clock.now += FIVE_MINUTES - 1;
    expect(await read("a")).toBe("a-1");
    clock.now += 1;
    expect(await read("a")).toBe("a-2");
  });

  it("never keeps one past the moment that it stops being true, a plan's end", async () => {
    const { clock, read } = opened();
    const end = new Date(clock.now + 60_000);
    await read("a", end);
    clock.now += 60_000;
    expect(await read("a")).toBe("a-2");
    // And one that ends later than that is still read again after five minutes.
    await read("b", new Date(clock.now + 2 * FIVE_MINUTES));
    clock.now += FIVE_MINUTES;
    expect(await read("b")).toBe("b-4");
  });

  it("forgets the one that changed, and tells the others which", async () => {
    const { cache, told, read } = opened();
    await read("a");
    await read("b");
    cache.forget("a");
    expect(told).toHaveBeenCalledExactlyOnceWith("a");
    expect(await read("a")).toBe("a-3");
    expect(await read("b")).toBe("b-2");
  });

  it("tells nobody of what it heard from another", async () => {
    const { cache, told, read } = opened();
    await read("a");
    cache.drop("a");
    expect(await read("a")).toBe("a-2");
    cache.drop();
    expect(await read("a")).toBe("a-3");
    expect(told).not.toHaveBeenCalled();
  });

  it("doesn't keep what was read before a change that came meanwhile", async () => {
    const { cache, read } = opened();
    const slow = cache.through("a", async () => {
      cache.drop("a");
      return Promise.resolve({ value: "from before the change" });
    });
    expect(await slow).toBe("from before the change");
    expect(await read("a")).toBe("a-1");
  });

  it("reads again when asked for a fresh one, and keeps that", async () => {
    const { cache, read } = opened();
    await read("a");
    expect(await cache.fresh("a", () => Promise.resolve({ value: "new" }))).toBe("new");
    expect(await read("a")).toBe("new");
  });

  it("keeps nothing while it can't hear the others", async () => {
    const { clock, read } = opened({ mayKeep: false });
    expect([await read("a"), await read("a")]).toEqual(["a-1", "a-2"]);
    clock.mayKeep = true;
    expect([await read("a"), await read("a")]).toEqual(["a-3", "a-3"]);
  });
});
