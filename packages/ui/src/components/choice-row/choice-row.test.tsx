import { fireEvent, render, screen } from "@testing-library/react-native";

import { ChoiceRow } from "./choice-row";

describe("ChoiceRow", () => {
  it("shows what is chosen, is named by both, and opens on press", async () => {
    const onPress = jest.fn();
    await render(<ChoiceRow label="Nights" value="12 to 14 February 2027" onPress={onPress} />);
    expect(screen.getByText("Nights")).toBeOnTheScreen();
    expect(screen.getByText("12 to 14 February 2027")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Nights: 12 to 14 February 2027" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("stands two to a row in a phone's card, and shares the width of a desk's bar", async () => {
    await render(<ChoiceRow label="Guests" value="300" onPress={jest.fn()} />);
    expect(screen.getByRole("button").props.className).toContain("basis-30");
    await screen.rerender(<ChoiceRow look="bar" label="Guests" value="300" onPress={jest.fn()} />);
    expect(screen.getByRole("button").props.className).toContain("basis-0");
  });
});
