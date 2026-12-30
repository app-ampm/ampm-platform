import { View } from "react-native";

import { act, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Screen } from "../screen";
import { Text } from "../text";
import { LongRows } from "./long-rows";

const ROWS = Array.from({ length: 2000 }, (_, index) => `Guest ${index + 1}`);

const list = (rows: readonly string[]) => (
  <LongRows rows={rows} keyExtractor={(row) => row} renderRow={(row) => <Text>{row}</Text>} />
);
const drawn = () => screen.getAllByText(/^Guest \d+$/).map(({ children }) => String(children[0]));

describe("LongRows", () => {
  /** How far below the top of the window the list begins; less than none once it has scrolled past. */
  let top = 0;
  beforeEach(() => {
    top = 0;
    jest.spyOn(View.prototype, "measureInWindow").mockImplementation((...given: unknown[]) => {
      const [done] = given as [(...at: number[]) => void];
      done(0, top, 390, 0);
    });
  });
  afterEach(() => jest.restoreAllMocks());

  const scrollTo = async (y: number) => {
    top = -y;
    await fireEvent.scroll(screen.getByTestId("page-scroll"), {
      nativeEvent: { contentOffset: { x: 0, y } },
    });
  };

  it("draws the rows near the window alone, and keeps the room of the others", async () => {
    await renderWithProviders(<Screen testID="page">{list(ROWS)}</Screen>);
    expect(drawn()).toHaveLength(50);
    expect(screen.getAllByTestId("rows-left-out")).toHaveLength(195);

    await scrollTo(100 * 72 * 10);
    const there = drawn();
    expect(there).toContain("Guest 1001");
    expect(there).not.toContain("Guest 1");
    expect(there.length).toBeLessThanOrEqual(90);

    await scrollTo(0);
    expect(drawn()).toContain("Guest 1");
  });

  it("gives a group it leaves out the height it had", async () => {
    await renderWithProviders(<Screen testID="page">{list(ROWS)}</Screen>);
    const first = screen.getByText("Guest 1").parent;
    await act(() => fireEvent(first!, "layout", { nativeEvent: { layout: { height: 2500 } } }));
    await scrollTo(100_000);
    const [above] = screen.getAllByTestId("rows-left-out");
    expect(above).toHaveStyle({ height: 2500 });
  });

  it("draws every row where nothing says that the page scrolls", async () => {
    await renderWithProviders(<Screen scroll={false}>{list(ROWS.slice(0, 200))}</Screen>);
    expect(drawn()).toHaveLength(200);
  });

  it("tells each row its place in the whole list", async () => {
    await renderWithProviders(
      <LongRows
        rows={ROWS.slice(0, 60)}
        keyExtractor={(row) => row}
        renderRow={(row, index) => <Text>{`${index}: ${row}`}</Text>}
      />,
    );
    expect(screen.getByText("59: Guest 60")).toBeOnTheScreen();
  });
});
