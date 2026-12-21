import { ScrollView, Text } from "react-native";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { ScrollRow } from "./scroll-row";

const hidden = { includeHiddenElements: true } as const;

async function layOut(viewport: number, content: number) {
  const row = screen.getByTestId("chips");
  await fireEvent(row, "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: viewport, height: 52 } },
  });
  await fireEvent(row, "contentSizeChange", content, 52);
  return row;
}

describe("ScrollRow", () => {
  beforeEach(() =>
    renderWithProviders(
      <ScrollRow accessibilityLabel="Stages" testID="chips">
        <Text>All</Text>
      </ScrollRow>,
    ),
  );

  it("is a named row with no arrow while everything fits", async () => {
    await layOut(390, 300);
    expect(screen.getByLabelText("Stages")).toBeOnTheScreen();
    expect(screen.queryByTestId("chips-arrow-start", hidden)).toBeNull();
    expect(screen.queryByTestId("chips-arrow-end", hidden)).toBeNull();
  });

  it("shows an arrow at each end that hides some, and moves the row along", async () => {
    const scrollTo = jest
      .spyOn(ScrollView.prototype, "scrollTo")
      .mockImplementation(() => undefined);
    const row = await layOut(390, 1000);
    expect(screen.queryByTestId("chips-arrow-start", hidden)).toBeNull();
    await fireEvent.press(screen.getByTestId("chips-arrow-end", hidden));
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ x: 273 }));
    await fireEvent.scroll(row, { nativeEvent: { contentOffset: { x: 610, y: 0 } } });
    expect(screen.getByTestId("chips-arrow-start", hidden)).toBeOnTheScreen();
    expect(screen.queryByTestId("chips-arrow-end", hidden)).toBeNull();
    scrollTo.mockRestore();
  });
});
