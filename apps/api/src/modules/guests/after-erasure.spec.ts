import { describe, expect, it } from "vitest";

import { householdAfter, nextContact, type Housemate } from "./after-erasure.js";

const mate = (id: string, extra: Partial<Housemate> = {}): Housemate => ({
  ...{ id, firstName: id, lastName: null, ageBand: "adult", isGroupPrimary: false },
  ...{ phone: null, whatsappNumber: null, email: null },
  ...{ createdAt: new Date("2027-01-01T00:00:00Z"), deletedAt: null },
  ...extra,
});
const off = { deletedAt: new Date("2027-01-02T00:00:00Z") };

describe("a household once some of it are erased (D-394)", () => {
  it("goes with the last of it, leaves the list with the last who was on it, and otherwise stays", () => {
    const onList = { isOnList: true };
    expect(householdAfter(onList, [])).toBe("erased");
    expect(householdAfter({ isOnList: false }, [])).toBe("erased");
    expect(householdAfter(onList, [mate("a", off)])).toBe("taken_off");
    expect(householdAfter(onList, [mate("a", off), mate("b")])).toBe("stays");
    expect(householdAfter({ isOnList: false }, [mate("a", off)])).toBe("stays");
  });

  it("is written to through a grown-up AMPM can reach, before one it cannot, before a child", () => {
    const child = mate("child", { ageBand: "child", phone: "+919820000001" });
    const quiet = mate("quiet");
    const reached = mate("reached", { email: "r@example.com" });
    expect(nextContact([child, quiet, reached])?.id).toBe("reached");
    expect(nextContact([child, quiet])?.id).toBe("quiet");
    expect(nextContact([child])?.id).toBe("child");
  });

  it("among equals is written to through who came on the list first", () => {
    const later = mate("a", { createdAt: new Date("2027-01-05T00:00:00Z") });
    expect(nextContact([later, mate("c"), mate("b")])?.id).toBe("b");
  });

  it("keeps the main contact it has, and has none once nobody is on the list", () => {
    expect(nextContact([mate("a"), mate("b", { isGroupPrimary: true })])).toBeNull();
    expect(nextContact([mate("a", { ...off, isGroupPrimary: true })])).toBeNull();
  });
});
