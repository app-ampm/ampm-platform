import { classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Rating } from "./rating";
import { RatingInput } from "./rating-input";

const boxClasses = (rating: number) =>
  classes(screen.getByTestId(`rating-${rating}`).props.className);

describe("Rating", () => {
  it("says how many of five are given, once", async () => {
    await renderWithProviders(<Rating value={3} />);
    expect(screen.getAllByText("3 out of 5")).toHaveLength(1);
  });
});

describe("RatingInput", () => {
  const props = { label: "How did we do?", onChange: jest.fn(), testID: "rating" };

  it("is five radios, and reports how many are pressed", async () => {
    await renderWithProviders(<RatingInput {...props} value={null} />);
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    await fireEvent.press(screen.getByRole("radio", { name: "4 out of 5" }));
    expect(props.onChange).toHaveBeenCalledWith(4);
  });

  it("marks the one chosen and no other, and writes how many it is", async () => {
    await renderWithProviders(<RatingInput {...props} value={4} />);
    expect(screen.getByRole("radio", { name: "4 out of 5" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "3 out of 5" })).not.toBeChecked();
    expect(boxClasses(4)).toEqual(expect.arrayContaining(["bg-highlight", "border-brand"]));
    expect(boxClasses(3)).toContain("border-strong");
    expect(screen.getByText("4 out of 5")).toBeOnTheScreen();
  });

  it("says what they mean, and when none is given and one has to be", async () => {
    const helpText = "Five is all you hoped";
    const { rerender } = await renderWithProviders(
      <RatingInput {...props} value={null} helpText={helpText} />,
    );
    expect(screen.getByText(helpText)).toBeOnTheScreen();
    await rerender(
      <RatingInput {...props} value={null} helpText={helpText} errorText="Choose one to five" />,
    );
    expect(screen.queryByText(helpText)).toBeNull();
    expect(screen.getByText("Choose one to five")).toBeOnTheScreen();
  });
});
