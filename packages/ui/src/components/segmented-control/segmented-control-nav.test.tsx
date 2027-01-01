import { classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { SegmentedControl } from "./segmented-control";
import {
  segmentLabelStyles,
  segmentStyles,
  segmentedScrollStyles,
  segmentedTrackStyles,
} from "./segmented-control.styles";

const PAGES = [
  { value: "places", label: "Places" },
  { value: "search", label: "Search" },
] as const;

/** An area's pages (the hotel pages at a desk): a row of words, a gold line under the one on screen. */
describe("SegmentedControl as an area's pages", () => {
  it("marks the page on screen and reports another", async () => {
    const onChange = jest.fn();
    await renderWithProviders(
      <SegmentedControl
        variant="nav"
        accessibilityLabel="Hotel pages"
        options={PAGES}
        value="search"
        onChange={onChange}
        testID="pages"
      />,
    );
    expect(screen.getByRole("tab", { name: "Search" })).toBeSelected();
    expect(classes(screen.getByTestId("pages-search-pill").props.className)).toContain(
      "border-brand",
    );
    expect(classes(screen.getByTestId("pages-places-pill").props.className)).toContain(
      "bg-transparent",
    );
    await fireEvent.press(screen.getByRole("tab", { name: "Places" }));
    expect(onChange).toHaveBeenCalledWith("places");
  });

  it("has no track behind it, on the page or when it scrolls", () => {
    expect(classes(segmentedTrackStyles({ variant: "nav" }))).not.toContain("bg-track");
    expect(classes(segmentedScrollStyles({ variant: "nav" }))).not.toContain("bg-track");
  });

  it("leaves the other pages without a fill, as a record's tabs do", () => {
    expect(classes(segmentStyles({ variant: "nav" }))).not.toContain("bg-track");
    expect(classes(segmentStyles({ variant: "tabs" }))).not.toContain("bg-track");
    expect(classes(segmentLabelStyles({ variant: "nav", state: "selected" }))).toContain(
      "text-primary",
    );
  });
});
