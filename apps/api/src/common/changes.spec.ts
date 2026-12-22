import { describe, expect, it } from "vitest";

import { changesOf, isChanged } from "./changes.js";

describe("changesOf", () => {
  const stored = { name: "Sangeet", theme: null as string | null, guests: 200 };

  it("keeps the fields that change, as they were and as they will be", () => {
    const changes = changesOf<Partial<typeof stored>>(stored, { theme: "Marigold", guests: 250 });
    expect(changes).toEqual({
      before: { theme: null, guests: 200 },
      after: { theme: "Marigold", guests: 250 },
    });
    expect(isChanged(changes)).toBe(true);
  });

  it("leaves out a field sent as it already is, or as nothing at all", () => {
    const changes = changesOf<Partial<typeof stored>>(stored, {
      name: "Sangeet",
      theme: undefined,
    });
    expect(changes).toEqual({ before: {}, after: {} });
    expect(isChanged(changes)).toBe(false);
  });
});
