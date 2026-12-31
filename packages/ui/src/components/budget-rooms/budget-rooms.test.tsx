import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { BudgetRooms, BudgetRoomsKey } from "./budget-rooms";

const ROOMS = [
  { id: "venue", name: "Venue and rooms", planned: 60, approved: 60, paid: 30 },
  { id: "food", name: "Food and drink", planned: 40, approved: 10, paid: 0 },
];
const hidden = { includeHiddenElements: true };

async function show(rooms: Parameters<typeof BudgetRooms>[0]["rooms"] = ROOMS) {
  await renderWithProviders(
    <BudgetRooms rooms={rooms} formatAmount={(amount) => `₹${amount}`} testID="plan" />,
  );
  if (!screen.queryByTestId("plan", hidden)) return;
  await fireEvent(screen.getByTestId("plan-inside", hidden), "layout", {
    nativeEvent: { layout: { width: 736, height: 400 } },
  });
}

describe("BudgetRooms", () => {
  it("draws every part with its name and what is planned", async () => {
    await show();
    expect(screen.getByText("Venue and rooms", hidden)).toBeOnTheScreen();
    expect(screen.getByText("₹60", hidden)).toBeOnTheScreen();
    expect(screen.getByText("50% paid", hidden)).toBeOnTheScreen();
    expect(screen.queryByText("0% paid", hidden)).toBeNull();
  });

  it("fills a room as far as it is approved, and gold as far as it is paid", async () => {
    await show();
    const fill = (testID: string) => screen.getByTestId(testID, hidden);
    expect(fill("budget-room-food-approved")).toHaveStyle({ height: "25%" });
    expect(fill("budget-room-venue-paid")).toHaveStyle({ height: "50%" });
  });

  it("is kept from a screen reader, as the table under it says all of it", async () => {
    await show();
    expect(screen.queryByText("Venue and rooms")).toBeNull();
  });

  it("isn't there while nothing is planned", async () => {
    await show([{ id: "venue", name: "Venue and rooms", planned: 0, approved: 0 }]);
    expect(screen.queryByTestId("plan", hidden)).toBeNull();
  });
});

describe("BudgetRoomsKey", () => {
  it("explains the gold only where what is paid is known", async () => {
    await renderWithProviders(<BudgetRoomsKey hasPaid />);
    expect(screen.getByText("Paid")).toBeOnTheScreen();
    expect(screen.getByText("Approved, not paid")).toBeOnTheScreen();
    await screen.rerender(<BudgetRoomsKey hasPaid={false} />);
    expect(screen.queryByText("Paid")).toBeNull();
    expect(screen.getByText("Approved")).toBeOnTheScreen();
  });
});
