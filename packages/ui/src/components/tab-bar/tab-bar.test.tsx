import { SafeAreaProvider } from "react-native-safe-area-context";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { MAX_TABS, TabBar } from "./tab-bar";
import type { TabBarItem } from "./tab-bar-item";
import { tabBarItemStyles, tabBarPillStyles, tabBarStyles } from "./tab-bar.styles";

const CLIENT_TABS: TabBarItem[] = [
  { key: "home", label: "Home", icon: "home" },
  { key: "hotels", label: "Hotels", icon: "hotel" },
  { key: "wedding", label: "Wedding", icon: "heart", locked: true },
  { key: "approvals", label: "Approvals", icon: "stamp", badge: 2 },
  { key: "more", label: "More", icon: "menu" },
];

const TEAM_TABS: TabBarItem[] = [
  { key: "home", label: "Home", icon: "home" },
  { key: "weddings", label: "Weddings", icon: "heart" },
  { key: "tasks", label: "Tasks", icon: "list-checks", badge: 3 },
  { key: "more", label: "More", icon: "more" },
];

const hidden = { includeHiddenElements: true } as const;

describe("TabBar", () => {
  it("is a list of tabs with the active one selected", async () => {
    await renderWithProviders(
      <TabBar items={CLIENT_TABS} activeKey="hotels" onSelect={() => undefined} testID="bar" />,
    );
    expect(screen.getByTestId("bar")).toHaveProp("accessibilityRole", "tablist");
    expect(screen.getByTestId("bar")).toHaveProp("accessibilityLabel", "Main navigation");
    expect(screen.getAllByRole("tab")).toHaveLength(5);
    expect(screen.getByRole("tab", { name: "Hotels" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Home" })).not.toBeSelected();
  });

  it("keeps a view under every pill, so Android still knows it is round when its tab opens", async () => {
    await renderWithProviders(
      <TabBar items={CLIENT_TABS} activeKey="hotels" onSelect={() => undefined} />,
    );
    for (const tab of screen.getAllByRole("tab")) {
      expect(tab.children[0]).toHaveProp("collapsable", false);
    }
  });

  it("reports the pressed tab's key, locked tabs included", async () => {
    const onSelect = jest.fn();
    await renderWithProviders(<TabBar items={CLIENT_TABS} activeKey="home" onSelect={onSelect} />);
    await fireEvent.press(screen.getByRole("tab", { name: "Hotels" }));
    await fireEvent.press(screen.getByRole("tab", { name: "Wedding, Locked" }));
    expect(onSelect.mock.calls).toEqual([["hotels"], ["wedding"]]);
  });

  it("quiets a locked tab, draws a lock and says it is locked", async () => {
    await renderWithProviders(
      <TabBar
        items={CLIENT_TABS}
        activeKey="home"
        onSelect={() => undefined}
        lockedLabel="opens when AMPM is appointed"
      />,
    );
    expect(
      screen.getByRole("tab", { name: "Wedding, opens when AMPM is appointed" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Wedding").props.className).toContain("text-primary/70");
  });

  it("shows a count and speaks it", async () => {
    await renderWithProviders(
      <TabBar items={CLIENT_TABS} activeKey="home" onSelect={() => undefined} />,
    );
    expect(screen.getByRole("tab", { name: "Approvals, 2 waiting" })).toBeOnTheScreen();
    // The Badge draws the count; screen readers get it from the tab's label instead.
    expect(screen.queryByText("2")).toBeNull();
    expect(screen.getByText("2", hidden)).toBeOnTheScreen();
  });

  it("caps a large count at 99+", async () => {
    const items = [{ key: "approvals", label: "Approvals", icon: "stamp", badge: 140 }] as const;
    await renderWithProviders(<TabBar items={items} activeKey="x" onSelect={() => undefined} />);
    expect(screen.getByText("99+", hidden)).toBeOnTheScreen();
  });

  it("puts the open tab's icon in the peacock pill, over a pearl label", async () => {
    await renderWithProviders(
      <TabBar items={CLIENT_TABS} activeKey="home" onSelect={() => undefined} testID="bar" />,
    );
    const pill = (key: string) => screen.getByTestId(`bar-${key}`).children[0];
    expect(pill("home")).toHaveProp("className", expect.stringContaining("bg-highlight"));
    expect(pill("hotels")).toHaveProp("className", expect.not.stringContaining("bg-highlight "));
    expect(screen.getByText("Home").props.className).toContain("font-sans-extrabold");
    expect(screen.getByText("Hotels").props.className).toContain("text-body");
  });

  it("draws five tabs at most: the app puts the rest behind More", async () => {
    const six = [...CLIENT_TABS, { key: "extra", label: "Extra", icon: "star" } as const];
    await renderWithProviders(<TabBar items={six} activeKey="home" onSelect={() => undefined} />);
    expect(screen.getAllByRole("tab")).toHaveLength(MAX_TABS);
    expect(screen.queryByText("Extra")).toBeNull();
  });

  it("is docked along the bottom, its foot in the home indicator's room, or sits in the flow", async () => {
    const metrics = {
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 47, bottom: 34, left: 0, right: 0 },
    };
    await renderWithProviders(
      <SafeAreaProvider initialMetrics={metrics}>
        <TabBar items={TEAM_TABS} activeKey="home" onSelect={() => undefined} testID="bar" />
      </SafeAreaProvider>,
    );
    expect(screen.getByTestId("bar")).toHaveStyle({ paddingBottom: 24 });
    expect(screen.getByTestId("bar").props.className).toContain("absolute");
    await screen.rerender(
      <TabBar
        items={TEAM_TABS}
        activeKey="home"
        onSelect={() => undefined}
        docked={false}
        testID="bar"
      />,
    );
    expect(screen.getByTestId("bar").props.className).not.toContain("absolute");
    expect(screen.getByTestId("bar")).toHaveStyle({ paddingBottom: 8 });
  });

  it("maps the bar and tab states to the token classes", () => {
    expect(tabBarStyles({})).toContain("rounded-t-bar");
    expect(tabBarStyles({})).toContain("on-night");
    expect(tabBarPillStyles({ state: "active" })).toContain("bg-highlight");
    expect(tabBarPillStyles({ state: "inactive" })).toContain("web:group-hover:bg-surface-inset");
    // 56 tall and a fifth of the bar: past the 44 target on every phone.
    expect(tabBarItemStyles).toContain("h-14");
    expect(tabBarItemStyles).toContain("web:focus-visible:shadow-halo");
  });
});
