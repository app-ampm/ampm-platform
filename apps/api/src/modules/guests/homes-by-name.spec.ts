import { describe, expect, it } from "vitest";

import { homesOf, pageOfHomes, type GuestOfHome } from "./homes-by-name.js";

const row = (firstName: string, householdId: string, householdName: string): GuestOfHome => ({
  guestId: firstName,
  firstName,
  lastName: null,
  ageBand: "adult",
  householdId,
  householdName,
});
const HOMES = homesOf(
  [row("Vikram", "b", "Rao family"), row("Dev", "a", "Mehta"), row("Nisha", "b", "Rao family")],
  ({ householdId }) => ({ key: householdId }),
);
const found = (asked: Partial<Parameters<typeof pageOfHomes>[1]>, homes = HOMES) =>
  pageOfHomes(homes, { limit: 10, ...asked });
const names = ({ items }: ReturnType<typeof found>) => items.map(({ household }) => household.name);

describe("homes by name", () => {
  it("puts people with their household, by name, with what else is read of it", () => {
    expect(names(found({}))).toEqual(["Mehta", "Rao family"]);
    expect(HOMES[1]?.people.map(({ name }) => name)).toEqual(["Vikram", "Nisha"]);
    expect(HOMES[1]?.key).toBe("b");
  });

  it("finds a home by its own name or by somebody in it", () => {
    expect(names(found({ search: "rao" }))).toEqual(["Rao family"]);
    expect(names(found({ search: "nisha RAO" }))).toEqual(["Rao family"]);
    expect(names(found({ search: "nisha mehta" }))).toEqual([]);
  });

  it("goes on after a home that is off the list by then", () => {
    const { items, nextCursor } = found({ limit: 1 });
    expect(items).toHaveLength(1);
    const cursor = nextCursor ?? "";
    expect(names(found({ cursor }))).toEqual(["Rao family"]);
    expect(names(found({ cursor }, HOMES.slice(1)))).toEqual(["Rao family"]);
    expect(found({ cursor }).nextCursor).toBeNull();
  });

  it("refuses a cursor that is none", () => {
    expect(() => found({ cursor: "nonsense" })).toThrow();
  });
});
