import { View } from "react-native";

import { renderWithProviders, screen } from "../../test/render";
import { drawSurfaces, GOLD, MIDNIGHT } from "../../test/surfaces";
import { NavRail, type NavRailItem } from "../nav-rail";
import { Badge } from "./badge";

const AREAS: NavRailItem[] = [
  { key: "home", label: "Home", icon: "home" },
  { key: "inbox", label: "Inbox", icon: "list-checks", badge: 3 },
];

/** The pill round a count drawn for the eye. */
const pillOf = (count: string) => screen.getByText(count, { includeHiddenElements: true }).parent;

describe("Badge as a phone draws it", () => {
  beforeEach(drawSurfaces);
  afterEach(() => jest.restoreAllMocks());

  it("stays the same count when its menu item opens, and when another does", async () => {
    const rail = (activeKey: string) => (
      <NavRail items={AREAS} activeKey={activeKey} onSelect={() => undefined} />
    );
    const view = await renderWithProviders(rail("home"));
    const drawn = pillOf("3");
    expect(drawn).toHaveStyle({ backgroundColor: GOLD });

    await view.rerender(rail("inbox"));
    expect(pillOf("3")).toHaveStyle({ backgroundColor: MIDNIGHT });
    expect(pillOf("3") === drawn).toBe(true);
    await view.rerender(rail("home"));
    expect(pillOf("3")).toHaveStyle({ backgroundColor: GOLD });
    expect(pillOf("3") === drawn).toBe(true);
  });

  it("takes the colours of the card it stands on: never gold on gold", async () => {
    await renderWithProviders(
      <View className="on-gold bg-surface">
        <Badge count={4} testID="badge" />
      </View>,
    );
    expect(screen.getByTestId("badge")).toHaveStyle({ backgroundColor: MIDNIGHT });
  });
});
