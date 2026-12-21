import { fireEvent, render, screen } from "@testing-library/react-native";

import { ChoiceRow } from "./choice-row";

describe("ChoiceRow", () => {
  it("shows what is chosen, is named by both, and opens on press", async () => {
    const onPress = jest.fn();
    await render(
      <ChoiceRow icon="calendar" label="Dates" value="12–14 Feb 2027" onPress={onPress} />,
    );
    expect(screen.getByText("Dates")).toBeOnTheScreen();
    expect(screen.getByText("12–14 Feb 2027")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Dates: 12–14 Feb 2027" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("is 48 tall in a card and 66 in a search bar", async () => {
    await render(<ChoiceRow icon="users" label="Guests" value="300" onPress={jest.fn()} />);
    expect(screen.getByRole("button").props.className).toContain("min-h-12");
    await screen.rerender(
      <ChoiceRow look="bar" icon="users" label="Guests" value="300" onPress={jest.fn()} />,
    );
    expect(screen.getByRole("button").props.className).toContain("min-h-16.5");
  });
});
