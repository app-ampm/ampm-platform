import { useState } from "react";

import { HOME_COUNTRY, type TypedPhone } from "@ampm/core";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { PhoneInput } from "./phone-input";

const onChange = jest.fn();

function Harness({ errorText, disabled }: { errorText?: string; disabled?: boolean }) {
  const [value, setValue] = useState<TypedPhone>({ country: HOME_COUNTRY, number: "" });
  return (
    <PhoneInput
      label="Mobile"
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
      errorText={errorText}
      disabled={disabled}
      testID="mobile"
    />
  );
}

beforeEach(() => onChange.mockClear());

describe("PhoneInput (D-442)", () => {
  it("starts on India and says the country with its code", async () => {
    await renderWithProviders(<Harness />);
    expect(screen.getByText("+91")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Country of the number: India (+91)" }),
    ).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Mobile"), "98765 43210");
    expect(onChange).toHaveBeenLastCalledWith({ country: "IN", number: "98765 43210" });
  });

  it("finds another country by its name or its code, and keeps the number", async () => {
    await renderWithProviders(<Harness />);
    await fireEvent.changeText(screen.getByLabelText("Mobile"), "50 123 4567");
    await fireEvent.press(screen.getByTestId("mobile-country"));
    await fireEvent.changeText(await screen.findByLabelText("Search countries"), "+971");
    expect(screen.queryByTestId("mobile-country-option-IN")).toBeNull();
    await fireEvent.press(screen.getByTestId("mobile-country-option-AE"));
    expect(onChange).toHaveBeenLastCalledWith({ country: "AE", number: "50 123 4567" });
    expect(screen.getByText("+971")).toBeOnTheScreen();
  });

  it("moves to the country of a number that comes with its code", async () => {
    await renderWithProviders(<Harness />);
    await fireEvent.changeText(screen.getByLabelText("Mobile"), "+44 7911 123456");
    expect(onChange).toHaveBeenLastCalledWith({ country: "GB", number: "7911 123456" });
    expect(screen.getByText("+44")).toBeOnTheScreen();
  });

  it("shows an error as every field does, and holds the list back while it can't change", async () => {
    await renderWithProviders(<Harness errorText="Enter a 10-digit number" disabled />);
    expect(screen.getByText("Enter a 10-digit number")).toBeOnTheScreen();
    expect(screen.getByTestId("mobile-country")).toBeDisabled();
  });
});
