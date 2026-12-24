import { useState } from "react";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { TimeInput } from "./time-input";

const onChange = jest.fn();

function Field({ start }: { readonly start: string }) {
  const [time, setTime] = useState(start);
  return (
    <TimeInput
      label="Starts"
      value={time}
      onChange={(value) => {
        onChange(value);
        setTime(value);
      }}
    />
  );
}

const field = () => screen.getByLabelText("Starts");

beforeEach(() => onChange.mockClear());

describe("TimeInput", () => {
  it("gives an example of a time while it is empty", async () => {
    await renderWithProviders(<Field start="" />);
    expect(field()).toHaveProp("placeholder", "e.g. 19:30");
  });

  it("takes a time as anyone writes it, and reads it back on the 24-hour clock once left", async () => {
    await renderWithProviders(<Field start="18:00" />);
    expect(field().props.value).toBe("18:00");
    await fireEvent.changeText(field(), "7:30 pm");
    expect(field().props.value).toBe("7:30 pm");
    expect(onChange).toHaveBeenLastCalledWith("19:30");
    await fireEvent(field(), "blur");
    expect(field().props.value).toBe("19:30");
  });

  it("leaves what is not a time as it was typed, and can be emptied", async () => {
    await renderWithProviders(<Field start="18:00" />);
    await fireEvent.changeText(field(), "late");
    await fireEvent(field(), "blur");
    expect(field().props.value).toBe("late");
    await fireEvent.changeText(field(), "");
    expect(onChange).toHaveBeenLastCalledWith("");
  });
});
