import { useState } from "react";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { DateInput, type DateInputProps } from "./date-input";

const onChange = jest.fn();

function Field({ start, ...props }: { readonly start: string } & Partial<DateInputProps>) {
  const [day, setDay] = useState(start);
  return (
    <DateInput
      label="First night"
      {...props}
      value={day}
      onChange={(value) => {
        onChange(value);
        setDay(value);
      }}
    />
  );
}

const field = () => screen.getByLabelText(/^First night(, required)?$/);
const openCalendar = () =>
  fireEvent.press(screen.getByRole("button", { name: "First night: choose from a calendar" }));

beforeEach(() => onChange.mockClear());

describe("DateInput", () => {
  it("says what to do while it is empty, and shows no day that looks chosen", async () => {
    await renderWithProviders(<Field start="" />);
    expect(field()).toHaveProp("placeholder", "Choose a date");
  });

  it("takes a day as anyone writes it, and reads it back in words once left", async () => {
    await renderWithProviders(<Field start="2027-02-12" />);
    expect(field().props.value).toBe("12 February 2027");
    await fireEvent.changeText(field(), "14/2/2027");
    expect(field().props.value).toBe("14/2/2027");
    expect(onChange).toHaveBeenLastCalledWith("2027-02-14");
    await fireEvent(field(), "blur");
    expect(field().props.value).toBe("14 February 2027");
  });

  it("leaves what is not a real day as it was typed", async () => {
    await renderWithProviders(<Field start="" />);
    await fireEvent.changeText(field(), "31 February 2027");
    await fireEvent(field(), "blur");
    expect(onChange).toHaveBeenLastCalledWith("31 February 2027");
    expect(field().props.value).toBe("31 February 2027");
  });

  it("chooses a day from its calendar, which then closes", async () => {
    await renderWithProviders(<Field start="2027-02-12" earliest="2027-02-10" />);
    await openCalendar();
    expect(screen.getByRole("button", { name: "Tuesday 9 February 2027" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Sunday 14 February 2027" }));
    expect(onChange).toHaveBeenCalledWith("2027-02-14");
    expect(field().props.value).toBe("14 February 2027");
    expect(screen.queryByRole("header", { name: "February 2027" })).toBeNull();
  });

  it("can be emptied from the calendar unless the day is needed", async () => {
    const { unmount } = await renderWithProviders(<Field start="2027-02-12" />);
    await openCalendar();
    await fireEvent.press(screen.getByRole("button", { name: "Clear this date" }));
    expect(onChange).toHaveBeenCalledWith("");
    await unmount();
    await renderWithProviders(<Field start="2027-02-12" required />);
    await openCalendar();
    expect(screen.queryByRole("button", { name: "Clear this date" })).toBeNull();
  });

  it("offers no calendar while disabled", async () => {
    await renderWithProviders(<Field start="2027-02-12" disabled />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
