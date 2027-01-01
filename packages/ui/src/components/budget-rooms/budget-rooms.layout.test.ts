import { hatching, planRooms, type BudgetRoom } from "./budget-rooms.layout";

const room = (id: string, planned: number, approved = 0, paid?: number): BudgetRoom => ({
  id,
  name: id,
  planned,
  approved,
  ...(paid === undefined ? {} : { paid }),
});
const PLAN = { width: 736, height: 400 };
const ROOMS = [
  room("invites", 320),
  room("venue", 5630, 5630, 4000),
  room("food", 2400, 1420),
  room("décor", 2200, 1850),
  room("film", 980),
  room("music", 800, 720),
  room("transport", 650, 650),
  room("makeup", 420, 390),
];

describe("a budget as rooms", () => {
  it("gives every part an area as large as its share of the plan, the largest first", () => {
    const drawn = planRooms(ROOMS, PLAN);
    expect(drawn.map(({ room: { id } }) => id).slice(0, 3)).toEqual(["venue", "food", "décor"]);
    const whole = ROOMS.reduce((total, { planned }) => total + planned, 0);
    for (const { room: part, width, height } of drawn) {
      expect((width * height) / (PLAN.width * PLAN.height)).toBeCloseTo(part.planned / whole);
    }
  });

  it("fills the plan from wall to wall, with no room over another", () => {
    const drawn = planRooms(ROOMS, PLAN);
    for (const one of drawn) {
      expect(one.left).toBeGreaterThanOrEqual(0);
      expect(one.top).toBeGreaterThanOrEqual(0);
      expect(one.left + one.width).toBeLessThanOrEqual(PLAN.width + 0.01);
      expect(one.top + one.height).toBeLessThanOrEqual(PLAN.height + 0.01);
      for (const other of drawn) {
        if (other === one) continue;
        const across =
          Math.min(one.left + one.width, other.left + other.width) - Math.max(one.left, other.left);
        const down =
          Math.min(one.top + one.height, other.top + other.height) - Math.max(one.top, other.top);
        expect(Math.min(across, down)).toBeLessThan(0.01);
      }
    }
  });

  it("fills a room as far as it is approved and paid, never past its walls", () => {
    const [over, half] = planRooms([room("over", 100, 140, 120), room("half", 50, 25)], PLAN);
    expect([over?.approvedShare, over?.paidShare]).toEqual([1, 1]);
    expect([half?.approvedShare, half?.paidShare]).toEqual([0.5, 0]);
  });

  it("leaves the words out of a room that can't hold them", () => {
    const drawn = planRooms([room("venue", 9000), room("cards", 40)], PLAN);
    expect(drawn.map(({ words }) => words)).toEqual(["full", "none"]);
  });

  it("has no room for what has nothing planned, and no plan without a width", () => {
    expect(planRooms([room("venue", 10), room("later", 0)], PLAN)).toHaveLength(1);
    expect(planRooms([room("later", 0)], PLAN)).toEqual([]);
    expect(planRooms(ROOMS, { width: 0, height: 400 })).toEqual([]);
  });
});

describe("the hatching", () => {
  it("covers the room from its first corner to its last", () => {
    expect(hatching(20, 10, 10)).toBe("M0 10L10 0M0 20L20 0M0 30L30 0");
    expect(hatching(0, 10, 10)).toBe("");
  });
});
