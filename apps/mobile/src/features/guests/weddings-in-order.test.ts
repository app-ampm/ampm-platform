import { weddingsInOrder } from "./weddings-in-order";

const wedding = (dateFrom: string, dateTo: string) => ({ dateFrom, dateTo });

describe("weddingsInOrder", () => {
  it("puts the next wedding first, and those that are over last, the latest of them first", () => {
    const longOver = wedding("2025-11-18", "2025-11-20");
    const justOver = wedding("2026-12-23", "2026-12-25");
    const today = wedding("2026-12-24", "2026-12-26");
    const next = wedding("2027-02-12", "2027-02-14");
    const later = wedding("2027-04-24", "2027-04-26");
    expect(weddingsInOrder([longOver, justOver, today, next, later], "2026-12-26")).toEqual([
      today,
      next,
      later,
      justOver,
      longOver,
    ]);
  });

  it("is what it was while none is over", () => {
    const some = [wedding("2027-02-12", "2027-02-14"), wedding("2027-04-24", "2027-04-26")];
    expect(weddingsInOrder(some, "2026-12-26")).toEqual(some);
  });
});
