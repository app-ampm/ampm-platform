import { drawTables, planVenues, tableGrid, VENUE_GAP } from "./venue-scale.layout";

const LAWN = { id: "lawn", lengthM: 45, widthM: 28, isOpenAir: true, tables: 35 };
const HALL = { id: "hall", lengthM: 20, widthM: 32, isOpenAir: false, tables: 42 };
const COURT = { id: "court", lengthM: 22, widthM: 16, isOpenAir: true, tables: 18 };
const ROOF = { id: "roof", lengthM: 24, widthM: 10, isOpenAir: true, tables: 12 };
const PORCH = { id: "porch", lengthM: 8, widthM: 5, isOpenAir: true, tables: null };
const DESK = { width: 1360, isStacked: false };

describe("venues at one scale", () => {
  it("sets the largest first, each with its long side across, and fits the row", () => {
    const { pointsPerMetre, rows } = planVenues([ROOF, HALL, LAWN, COURT], DESK);
    const [row] = rows;
    expect(rows).toHaveLength(1);
    expect(row?.venues.map(({ venue }) => venue.id)).toEqual(["lawn", "hall", "court", "roof"]);
    const hall = row?.venues[1];
    expect(hall?.width).toBeCloseTo(32 * pointsPerMetre);
    expect(hall?.height).toBeCloseTo(20 * pointsPerMetre);
    const wide = (row?.venues ?? []).reduce((total, { column }) => total + column, 0);
    expect(wide + VENUE_GAP * 3).toBeLessThanOrEqual(DESK.width);
    expect(row?.height).toBeCloseTo(28 * pointsPerMetre);
  });

  it("goes on to another row after four, at the same scale", () => {
    const { pointsPerMetre, rows } = planVenues([LAWN, HALL, COURT, ROOF, PORCH], DESK);
    expect(rows.map(({ venues }) => venues.length)).toEqual([4, 1]);
    expect(rows[1]?.venues[0]?.width).toBeCloseTo(8 * pointsPerMetre);
    // Its words need more room than the drawing.
    expect(rows[1]?.venues[0]?.column).toBeGreaterThan(8 * pointsPerMetre);
  });

  it("sets one under another on a phone, the longest across it", () => {
    const { rows } = planVenues([HALL, LAWN], { width: 350, isStacked: true });
    expect(rows).toHaveLength(2);
    expect(rows[0]?.venues[0]?.width).toBeCloseTo(350);
    expect(rows[1]?.venues[0]?.column).toBe(350);
  });

  it("draws nothing without a venue or a width", () => {
    expect(planVenues([], DESK).rows).toEqual([]);
    expect(planVenues([LAWN], { width: 0, isStacked: true }).rows).toEqual([]);
  });
});

describe("a venue's tables of ten", () => {
  it("fill a room of its shape in rows and columns", () => {
    expect(tableGrid(35, 45, 28)).toEqual({ columns: 7, rows: 5 });
    expect(tableGrid(1, 45, 28)).toEqual({ columns: 1, rows: 1 });
  });

  const drawn = (venue: typeof LAWN, width: number) => ({
    venue,
    width,
    height: (width * venue.widthM) / venue.lengthM,
    column: width,
  });

  it("are taken as far as the guests need them, a part of a table being a table", () => {
    const { tables } = drawTables(drawn(LAWN, 450), 254, 10);
    expect(tables).toHaveLength(35);
    expect(tables.filter(({ isTaken }) => isTaken)).toHaveLength(26);
    expect(drawTables(drawn(LAWN, 450), null, 10).tables.every(({ isTaken }) => isTaken)).toBe(
      true,
    );
  });

  it("stand inside the walls and clear of one another", () => {
    const { radius, tables } = drawTables(drawn(LAWN, 450), 100, 10);
    for (const { x, y } of tables) {
      expect(x - radius).toBeGreaterThan(0);
      expect(x + radius).toBeLessThan(450);
      expect(y + radius).toBeLessThan(280);
    }
    const [first, second] = tables;
    expect((second?.x ?? 0) - (first?.x ?? 0)).toBeGreaterThan(radius * 2);
  });

  it("are left out where they would be specks", () => {
    expect(drawTables(drawn(LAWN, 45), 100, 1).tables).toEqual([]);
  });
});
