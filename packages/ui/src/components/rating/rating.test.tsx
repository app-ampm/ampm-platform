import { fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { Rating } from "./rating";
import { RatingInput } from "./rating-input";

/** The flowers are drawings beside what is said, so a screen reader skips them. */
const HIDDEN = { includeHiddenElements: true };
const inColour = (view: ReturnType<typeof within>) =>
  view.queryAllByTestId("artwork-marigold", HIDDEN);

describe("Rating", () => {
  it("shows how many of five are given, and says it once", async () => {
    await renderWithProviders(<Rating value={3} testID="given" />);
    expect(screen.getByRole("image", { name: "3 out of 5" })).toBeOnTheScreen();
    expect(inColour(within(screen.getByTestId("given")))).toHaveLength(3);
  });
});

describe("RatingInput", () => {
  const props = { label: "How did we do?", onChange: jest.fn(), testID: "rating" };

  it("is five radios, and reports how many are pressed", async () => {
    await renderWithProviders(<RatingInput {...props} value={null} />);
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(inColour(within(screen.getByTestId("rating")))).toHaveLength(0);
    await fireEvent.press(screen.getByRole("radio", { name: "4 out of 5" }));
    expect(props.onChange).toHaveBeenCalledWith(4);
  });

  it("colours all of them up to the one chosen, and writes how many it is", async () => {
    await renderWithProviders(<RatingInput {...props} value={4} on="paper" />);
    expect(screen.getByRole("radio", { name: "4 out of 5" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "3 out of 5" })).not.toBeChecked();
    const group = within(screen.getByTestId("rating"));
    expect(inColour(group)).toHaveLength(4);
    expect(group.getAllByTestId("artwork-marigold-dim-light", HIDDEN)).toHaveLength(1);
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
