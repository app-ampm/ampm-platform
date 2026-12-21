import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { Calendar, type CalendarProps } from "./calendar";

const NOW = new Date("2026-12-21T06:30:00.000Z");
const onSelect = jest.fn();
const show = (props: Partial<CalendarProps> = {}) =>
  renderWithProviders(<Calendar value="" onSelect={onSelect} now={NOW} {...props} />);
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

beforeEach(() => onSelect.mockClear());

describe("Calendar", () => {
  it("opens at today's month, and hands back the day pressed", async () => {
    await show();
    expect(screen.getByRole("header", { name: "December 2026" })).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Monday 21 December 2026, today" }),
    ).toBeOnTheScreen();
    await press("Thursday 31 December 2026");
    expect(onSelect).toHaveBeenCalledWith("2026-12-31");
  });

  it("opens at the chosen day's month and marks it", async () => {
    await show({ value: "2027-02-14", opensAt: "2027-05-01" });
    expect(screen.getByRole("header", { name: "February 2027" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sunday 14 February 2027" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Monday 15 February 2027" })).not.toBeSelected();
  });

  it("opens beside the day it goes with while none is chosen, whatever was half typed", async () => {
    await show({ value: "14 Fe", opensAt: "2027-02-12" });
    expect(screen.getByRole("header", { name: "February 2027" })).toBeOnTheScreen();
  });

  it("turns the months, over the end of a year", async () => {
    await show();
    await press("Later month");
    expect(screen.getByRole("header", { name: "January 2027" })).toBeOnTheScreen();
    await press("Earlier month");
    await press("Earlier month");
    expect(screen.getByRole("header", { name: "November 2026" })).toBeOnTheScreen();
  });

  it("holds to the days that can be chosen", async () => {
    await show({ earliest: "2026-12-21", latest: "2027-01-02" });
    expect(screen.getByRole("button", { name: "Earlier month" })).toBeDisabled();
    await press("Sunday 20 December 2026");
    expect(onSelect).not.toHaveBeenCalled();
    await press("Later month");
    expect(screen.getByRole("button", { name: "Later month" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sunday 3 January 2027" })).toBeDisabled();
    await press("Saturday 2 January 2027");
    expect(onSelect).toHaveBeenCalledWith("2027-01-02");
  });
});
