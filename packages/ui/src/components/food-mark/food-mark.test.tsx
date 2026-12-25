import { classes, renderWithProviders, screen } from "../../test/render";
import { FoodMark } from "./food-mark";
import { FOOD_SHAPES } from "./food-mark.styles";

describe("FoodMark", () => {
  it.each([
    ["veg", "Veg", "border-food-veg"],
    ["non_veg", "Non-veg", "border-food-non-veg"],
  ] as const)(
    "says %s in words, and draws it in its own colour and shape",
    async (food, words, line) => {
      await renderWithProviders(<FoodMark of={food} testID="mark" />);
      const mark = screen.getByTestId("mark");
      expect(mark.props["aria-label"]).toBe(words);
      expect(classes(mark.props.className)).toContain(line);
      expect(JSON.stringify(screen.toJSON())).toContain(FOOD_SHAPES[food]);
    },
  );
});
