import { useState } from "react";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { DateInput } from "./date-input";

function Field({ start }: { readonly start: string }) {
  const [day, setDay] = useState(start);
  return <DateInput label="First night" value={day} onChange={setDay} />;
}

describe("DateInput", () => {
  it("reads a day back in words, and shows what was typed while it is being typed", async () => {
    await renderWithProviders(<Field start="2027-02-12" />);
    const field = screen.getByLabelText("First night");
    expect(field.props.value).toBe("12 Feb 2027");
    await fireEvent(field, "focus");
    expect(screen.getByLabelText("First night").props.value).toBe("2027-02-12");
    await fireEvent.changeText(screen.getByLabelText("First night"), "2027-02-14");
    await fireEvent(screen.getByLabelText("First night"), "blur");
    expect(screen.getByLabelText("First night").props.value).toBe("14 Feb 2027");
  });

  it("leaves what is not a real day as it was typed", async () => {
    await renderWithProviders(<Field start="2027-02-31" />);
    expect(screen.getByLabelText("First night").props.value).toBe("2027-02-31");
  });
});
