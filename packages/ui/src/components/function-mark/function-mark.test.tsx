import { classes, renderWithProviders, screen } from "../../test/render";
import { FunctionMark } from "./function-mark";

describe("FunctionMark", () => {
  it.each(["mehendi", "haldi", "sangeet", "wedding"] as const)(
    "draws %s in its own colour and leaves the name to the words beside it",
    async (name) => {
      await renderWithProviders(<FunctionMark of={name} testID="mark" />);
      const mark = screen.getByTestId("mark", { includeHiddenElements: true });
      expect(classes(mark.props.className)).toContain(`text-function-${name}`);
      expect(mark.props["aria-hidden"]).toBe(true);
    },
  );

  it("draws any other function in the deep peacock they share", async () => {
    await renderWithProviders(<FunctionMark of="other" testID="mark" />);
    const mark = screen.getByTestId("mark", { includeHiddenElements: true });
    expect(classes(mark.props.className)).toContain("text-highlight-deep");
  });
});
