import { classes, renderWithProviders, screen } from "../../test/render";
import { Text } from "../text";
import { FunctionArch } from "./function-arch";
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

describe("FunctionArch", () => {
  it("fills with the function's colour and prints its name in that colour's ink", async () => {
    await renderWithProviders(
      <FunctionArch of="haldi" width={81} height={120} testID="arch">
        <Text>Haldi</Text>
      </FunctionArch>,
    );
    const arch = screen.getByTestId("arch");
    expect(classes(arch.props.className)).toContain("text-function-haldi");
    expect(arch).toHaveStyle({ width: 81, height: 120 });
    expect(screen.getByText("Haldi")).toBeOnTheScreen();
  });
});
