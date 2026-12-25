import { describe, expect, it } from "vitest";

import type { RoomlessRow } from "./household-rooms.repository.js";
import { homeCursor, homesAfterCursor, homesOf, namedLike } from "./roomless-homes.js";

const row = (firstName: string, householdId: string, householdName: string): RoomlessRow => ({
  guestId: firstName,
  firstName,
  lastName: null,
  ageBand: "adult",
  householdId,
  householdName,
  needsRoom: "unknown",
  wishes: null,
});
const HOMES = homesOf([
  row("Vikram", "b", "Rao family"),
  row("Dev", "a", "Mehta"),
  row("Nisha", "b", "Rao family"),
]);
const names = (homes: readonly { household: { name: string } }[]) =>
  homes.map(({ household }) => household.name);

describe("homes without a room", () => {
  it("puts people with their household, by name", () => {
    expect(names(HOMES)).toEqual(["Mehta", "Rao family"]);
    expect(HOMES[1]?.people.map(({ name }) => name)).toEqual(["Vikram", "Nisha"]);
  });

  it("finds a home by its own name or by somebody in it", () => {
    expect(names(HOMES.filter(namedLike("rao")))).toEqual(["Rao family"]);
    expect(names(HOMES.filter(namedLike("nisha RAO")))).toEqual(["Rao family"]);
    expect(names(HOMES.filter(namedLike("nisha mehta")))).toEqual([]);
  });

  it("goes on after a home that has a room by then", () => {
    const cursor = homeCursor(HOMES[0]!);
    expect(names(homesAfterCursor(HOMES, cursor))).toEqual(["Rao family"]);
    expect(names(homesAfterCursor(HOMES.slice(1), cursor))).toEqual(["Rao family"]);
    expect(names(homesAfterCursor(HOMES))).toHaveLength(2);
  });

  it("refuses a cursor that is none", () => {
    expect(() => homesAfterCursor(HOMES, "nonsense")).toThrow();
  });
});
