import { ScrollView } from "react-native";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { PageChips } from "./page-chips";
import { PageList } from "./page-list";
import type { PageMenuItem } from "./page-menu.types";

const PAGES: PageMenuItem[] = [
  { key: "/account", label: "Your account", group: "You" },
  { key: "/notices", label: "Notifications", group: "You", count: 3 },
  { key: "/users", label: "People", group: "Your team", badge: 2 },
];

const layout = (x: number, y: number, width: number, height: number) => ({
  nativeEvent: { layout: { x, y, width, height } },
});

describe("PageList", () => {
  it("is a landmark named after the place, with the open page marked and each group named once", async () => {
    await renderWithProviders(
      <PageList
        place="Settings"
        pages={PAGES}
        activeKey="/notices"
        onSelect={jest.fn()}
        testID="p"
      />,
    );
    expect(screen.getByTestId("p")).toHaveProp("role", "navigation");
    expect(screen.getByLabelText("Pages of Settings")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Notifications, 3" })).toBeSelected();
    expect(screen.getByTestId("p-/notices")).toHaveProp("aria-current", "page");
    expect(screen.getByTestId("p-/account")).not.toHaveProp("aria-current");
    expect(screen.getAllByText("You")).toHaveLength(1);
    expect(screen.getByText("Your team")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "People, 2 waiting" })).toBeOnTheScreen();
  });

  it("opens a page, and hides itself where it may", async () => {
    const onSelect = jest.fn();
    const onHide = jest.fn();
    const list = { place: "Settings", pages: PAGES, activeKey: "/account", onSelect };
    const { rerender } = await renderWithProviders(<PageList {...list} onHide={onHide} />);
    await fireEvent.press(screen.getByRole("button", { name: "People, 2 waiting" }));
    expect(onSelect).toHaveBeenCalledWith("/users");
    await fireEvent.press(screen.getByRole("button", { name: "Hide this list" }));
    expect(onHide).toHaveBeenCalledTimes(1);
    await rerender(<PageList {...list} />);
    expect(screen.queryByRole("button", { name: "Hide this list" })).toBeNull();
  });
});

describe("a page that stands apart", () => {
  it("has a line of its own before it, in the list and in the row", async () => {
    const [first, second] = [PAGES[0], PAGES[2]] as const;
    if (!first || !second) throw new Error("no pages");
    const menu = { place: "Settings", activeKey: "/account", onSelect: jest.fn(), testID: "p" };
    const count = (from: PageMenuItem[], Menu: typeof PageList | typeof PageChips) =>
      renderWithProviders(<Menu {...menu} pages={from} />).then(async ({ toJSON, unmount }) => {
        const lines = JSON.stringify(toJSON()).split("border-subtle").length;
        await unmount();
        return lines;
      });
    for (const Menu of [PageList, PageChips]) {
      const without = await count([first, second], Menu);
      expect(await count([first, { ...second, isApart: true }], Menu)).toBe(without + 1);
    }
  });
});

describe("PageList of one record", () => {
  it("has the way back to them all over its name", async () => {
    const onPress = jest.fn();
    const list = { place: "Ananya and Kabir", pages: PAGES, activeKey: "/users" };
    await renderWithProviders(
      <PageList {...list} onSelect={jest.fn()} parent={{ label: "All weddings", onPress }} />,
    );
    expect(screen.getByLabelText("Pages of Ananya and Kabir")).toBeOnTheScreen();
    expect(screen.getByText("Ananya and Kabir")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "All weddings" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("PageChips", () => {
  const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo");
  beforeEach(() => scrollTo.mockReset().mockImplementation(() => undefined));
  afterAll(() => scrollTo.mockRestore());

  const chips = (activeKey: string, onSelect = jest.fn()) => (
    <PageChips
      place="Settings"
      pages={PAGES}
      activeKey={activeKey}
      onSelect={onSelect}
      testID="p"
    />
  );

  it("is the same landmark in a row, with the open page marked", async () => {
    const onSelect = jest.fn();
    await renderWithProviders(chips("/account", onSelect));
    expect(screen.getByLabelText("Pages of Settings")).toBeOnTheScreen();
    expect(screen.getByTestId("p-/account")).toHaveProp("aria-current", "page");
    await fireEvent.press(screen.getByRole("button", { name: "Notifications, 3" }));
    expect(onSelect).toHaveBeenCalledWith("/notices");
  });

  it("brings the open page into view when it is laid out, and again when another opens", async () => {
    const { rerender } = await renderWithProviders(chips("/users"));
    await fireEvent(screen.getByTestId("p-row"), "layout", layout(0, 0, 200, 52));
    await fireEvent(screen.getByTestId("p-/account"), "layout", layout(0, 4, 120, 44));
    await fireEvent(screen.getByTestId("p-/users"), "layout", layout(300, 4, 100, 44));
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ x: 250 }));
    await rerender(chips("/account"));
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ x: 0 }));
  });

  it("keeps the open page in view when a count makes the row longer", async () => {
    await renderWithProviders(chips("/users"));
    await fireEvent(screen.getByTestId("p-row"), "layout", layout(0, 0, 200, 52));
    await fireEvent(screen.getByTestId("p-/users"), "layout", layout(300, 4, 100, 44));
    scrollTo.mockClear();
    await fireEvent(screen.getByTestId("p-row"), "contentSizeChange", 400, 52);
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ x: 250 }));
  });
});
