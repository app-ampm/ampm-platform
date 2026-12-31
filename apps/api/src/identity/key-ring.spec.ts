import { describe, expect, it } from "vitest";

import { KeyRing } from "./key-ring.js";

const [ONE, TWO, THREE] = [Buffer.alloc(32, 1), Buffer.alloc(32, 2), Buffer.alloc(32, 3)];

describe("KeyRing", () => {
  const ring = new KeyRing({ number: 3, key: THREE }, [
    { number: 1, key: ONE },
    { number: 2, key: TWO },
  ]);

  it("signs with the key in use, and still knows the ones before it, the key in use first", () => {
    expect(ring.number).toBe(3);
    expect(ring.current).toBe(THREE);
    expect(ring.all.map(({ number }) => number)).toEqual([3, 1, 2]);
    expect(ring.keyOf(1)).toBe(ONE);
    expect(ring.keyOf(4)).toBeNull();
  });

  it("holds one key alone as number 1", () => {
    const alone = KeyRing.of(ONE);
    expect(alone.number).toBe(1);
    expect(alone.all).toEqual([{ number: 1, key: ONE }]);
  });

  it("refuses a number that two keys share", () => {
    expect(() => new KeyRing({ number: 1, key: TWO }, [{ number: 1, key: ONE }])).toThrow(
      /two keys/,
    );
  });
});
