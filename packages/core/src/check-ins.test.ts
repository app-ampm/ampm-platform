import { describe, expect, it } from "vitest";

import { insideCounts, withGuestsIn } from "./check-ins";
import type { FunctionCheckIns } from "./schemas/check-ins";

const id = (n: number) => `0192f1a0-0000-7000-8000-00000000000${n}`;
const EARLY = "2027-02-13T13:42:00.000Z";
const LATER = "2027-02-13T14:10:00.000Z";
const at = (functionId: string, extra: Partial<FunctionCheckIns> = {}): FunctionCheckIns => ({
  function: {
    ...{ id: functionId, name: "Sangeet", typeKey: "sangeet", functionDate: "2027-02-13" },
    ...{ startTime: "19:30", venue: null, wentLiveAt: null, endedAt: null },
  },
  expected: [id(1), id(2)],
  inside: [],
  ...extra,
});
const change = (guestIds: string[], isIn: boolean, happenedAt = LATER) => ({
  ...{ id: id(9), kind: "guests_in" as const, projectId: id(8), recordId: id(7), happenedAt },
  body: { guestIds, isIn },
});

describe("how full a function is (D-422)", () => {
  it("counts who is in against who said yes, and the others apart", () => {
    const inside = [id(1), id(3)].map((guestId) => ({ guestId, at: EARLY, by: "Hanna" }));
    expect(insideCounts(at(id(7), { inside }))).toEqual({ expected: 2, inside: 1, others: 1 });
    expect(insideCounts(at(id(7), { expected: [] }))).toEqual({
      ...{ expected: 0, inside: 0, others: 0 },
    });
  });
});

describe("guests checked in without a signal (D-413)", () => {
  const wedding = { functions: [at(id(6)), at(id(7))] };

  it("are in at that function alone, at the time they came, and whoever was in keeps theirs", () => {
    const one = withGuestsIn(wedding, change([id(1)], true, EARLY), "Hanna");
    const both = withGuestsIn(one, change([id(1), id(2), id(2)], true), "Kabir");
    expect(both.functions[0]).toBe(wedding.functions[0]);
    expect(both.functions[1]?.inside).toEqual([
      { guestId: id(1), at: EARLY, by: "Hanna" },
      { guestId: id(2), at: LATER, by: "Kabir" },
    ]);
  });

  it("are out again when it is taken back", () => {
    const one = withGuestsIn(wedding, change([id(1), id(2)], true), "Hanna");
    const back = withGuestsIn(one, change([id(1)], false), "Hanna");
    expect(back.functions[1]?.inside.map(({ guestId }) => guestId)).toEqual([id(2)]);
  });
});
