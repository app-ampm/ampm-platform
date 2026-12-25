import { Text } from "react-native";

import { act, render, screen } from "../test/render";
import { splitSide } from "./split-side";

/* One side of the app in sections (D-351): a page waits for its own, and the rest follow one by one. */

type Screens = Record<"Home" | "Leads" | "Lead" | "Hotels", object>;
type Section = "home" | "clients" | "hotels";

const SECTION_OF = { Home: "home", Leads: "clients", Lead: "clients", Hotels: "hotels" } as const;
const page = (words: string) => () => <Text>{words}</Text>;

/** A side whose files come when the test says so, and the order they were asked for in. */
function side() {
  const asked: Section[] = [];
  const waiting = new Map<Section, () => void>();
  const file = (section: Section, screens: object) => () => {
    asked.push(section);
    return new Promise<object>((resolve) => waiting.set(section, () => resolve(screens)));
  };
  return {
    asked,
    arrive: (section: Section) => act(async () => waiting.get(section)?.()),
    ...splitSide<Screens, Section>(SECTION_OF, {
      home: file("home", { Home: page("The dashboard") }),
      clients: file("clients", { Leads: page("The leads"), Lead: page("Priya and Dev") }),
      hotels: file("hotels", { Hotels: page("The hotels") }),
    }),
  };
}

describe("one side of the app, in sections", () => {
  it("fetches the section of the page that is opened, and no other", async () => {
    const { asked, arrive, screen: screenOf } = side();
    const Leads = screenOf("Leads");
    const Lead = screenOf("Lead");
    screenOf("Hotels");
    expect(asked).toEqual([]);
    await render(<Leads />);
    await arrive("clients");
    expect(screen.getByText("The leads")).toBeOnTheScreen();
    await render(<Lead />);
    expect(screen.getByText("Priya and Dev")).toBeOnTheScreen();
    expect(asked).toEqual(["clients"]);
  });

  it("fetches the rest one after the other, and what is here already not again", async () => {
    const { asked, arrive, preload, preloadAll } = side();
    void preload("home");
    await arrive("home");
    void preloadAll();
    await act(async () => undefined);
    expect(asked).toEqual(["home", "clients"]);
    await arrive("clients");
    expect(asked).toEqual(["home", "clients", "hotels"]);
  });
});
