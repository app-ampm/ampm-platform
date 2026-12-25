import type { MenuDetail } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import {
  failure,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  ok,
} from "../weddings/weddings.test-utils";
import { MenuScreen } from "./menu-screen";
import {
  AWAY,
  CATERER,
  DRAFTED,
  FOR_NOTHING,
  leadMe,
  LINE,
  menuFixture,
  menusApi,
  NOT_WRITTEN,
  NUMBERS,
  teamMe,
  WITH_FAMILY,
} from "./wedding-menus.test-utils";

/* One menu on its own page (TW-35, D-379): what each reader sees of it. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const part = (testID: string) => within(screen.getByTestId(testID));
async function open(menu: MenuDetail, me = leadMe(), routes = {}) {
  const api = menusApi(me, [menu], routes);
  const page = <MenuScreen projectId={WEDDING_ID} menuId={menu.id} />;
  const view = await renderWithApi(page, api.fetch);
  await screen.findByRole("header", { name: menu.title });
  return view;
}
const onHold = {
  [`/projects-admin/weddings/${WEDDING_ID}`]: () => ok(weddingFixture({ status: "on_hold" })),
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("a menu’s version", () => {
  it.each([1440, 390])(
    "is read course by course, the changes in gold, at %i wide",
    async (width) => {
      mockWindow.width = width;
      await open(WITH_FAMILY);
      expect(screen.getByTestId("menu-status")).toHaveTextContent("With the family");
      expect(screen.getByTestId("menu-changes")).toHaveTextContent(
        "3 changes since version 1, marked in gold. No longer on it: Jalebi.",
      );
      const dinner = part("course-1");
      expect(dinner.getByRole("header", { name: "Dinner" })).toBeOnTheScreen();
      expect(part("course-1-dish-0").getByLabelText("Non-veg")).toBeOnTheScreen();
      expect(part("course-1-dish-1").getByText("No onion or garlic. Jain")).toBeOnTheScreen();
      expect(part("course-1-dish-1").getByText("Changed")).toBeOnTheScreen();
      expect(part("course-0-dish-1").getByText("New")).toBeOnTheScreen();
      // What the family has takes no change.
      expect(screen.queryByTestId("course-1-add")).toBeNull();
      expect(screen.queryByRole("button", { name: /^Change / })).toBeNull();
    },
  );

  it("changes to the one before, which marks nothing", async () => {
    await open(WITH_FAMILY);
    await fireEvent.press(screen.getByRole("tab", { name: "Version 1" }));
    expect(screen.getByText("“No onion in the kadhi, please”")).toBeOnTheScreen();
    expect(screen.getByText("Jalebi")).toBeOnTheScreen();
    expect(screen.queryByTestId("menu-changes")).toBeNull();
    expect(screen.queryByText("New")).toBeNull();
  });

  it("asks for the first one when nobody has written it", async () => {
    await open(NOT_WRITTEN);
    expect(
      screen.getByText("Nobody has written it yet. Start the first version, then add its courses."),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add version 1" })).toBeOnTheScreen();
  });
});

describe("what a menu is, and who eats", () => {
  it("has who cooks, what a plate costs for all who come, and the numbers by now", async () => {
    await open(WITH_FAMILY);
    const facts = part("menu-facts");
    for (const text of [
      "Pheras, Sun 14 Feb",
      "Buffet and live counters",
      CATERER.vendor.name,
      "₹3,400",
      "₹8,53,400 for the 251 who come so far",
      LINE.title,
    ]) {
      expect(facts.getByText(text)).toBeOnTheScreen();
    }
    const numbers = part("menu-numbers");
    expect(numbers.getByText("251")).toBeOnTheScreen();
    expect(numbers.getByText("11 can’t come, 9 maybe, 41 to answer")).toBeOnTheScreen();
    expect(screen.queryByTestId("menu-left-out")).toBeNull();
  });

  it("warns of those with nothing marked for them", async () => {
    await open(DRAFTED);
    expect(screen.getByTestId("menu-left-out")).toHaveTextContent(
      /11 guests eat Jain food, and no dish is marked Jain\./,
    );
  });

  it("opens its function, its line and the headcount", async () => {
    await open(WITH_FAMILY);
    for (const testID of ["menu-function-open", "menu-line-open", "menu-headcount"]) {
      await fireEvent.press(screen.getByTestId(testID));
    }
    expect(mockPush.mock.calls.map(([href]) => href)).toEqual([
      {
        pathname: "/weddings/[projectId]/functions/[functionId]",
        params: { projectId: WEDDING_ID, functionId: WITH_FAMILY.function.id },
      },
      {
        pathname: "/weddings/[projectId]/budget/[lineId]",
        params: { projectId: WEDDING_ID, lineId: LINE.id },
      },
      expect.anything(),
    ]);
  });

  it("leaves out what its reader has no part in", async () => {
    const menu = menuFixture({ price: null, numbers: null, cook: { by: "vendor", vendor: null } });
    await open(menu, teamMe("RG"));
    const facts = part("menu-facts");
    expect(facts.getByText("A vendor")).toBeOnTheScreen();
    expect(facts.queryByText("A plate")).toBeNull();
    expect(facts.queryByText("Paid from")).toBeNull();
    expect(screen.queryByTestId("menu-numbers")).toBeNull();
    for (const testID of ["menu-edit", "menu-start", "menu-take-back", "menu-put-away"]) {
      expect(screen.queryByTestId(testID)).toBeNull();
    }
  });

  it("says so while nobody is asked to its function", async () => {
    await open(menuFixture({ numbers: { ...NUMBERS, invited: 0, coming: 0 } }));
    expect(
      screen.getByText("Nobody is asked to Pheras yet, so there are no numbers."),
    ).toBeOnTheScreen();
  });
});

describe("what stands in its way", () => {
  it("is a function that is off: the draft goes to nobody", async () => {
    await open(FOR_NOTHING);
    expect(screen.getByTestId("menu-function-off")).toBeOnTheScreen();
    expect(screen.queryByTestId("menu-function-open")).toBeNull();
    await fireEvent.press(screen.getByTestId("menu-share"));
    expect(await screen.findByText("Choose another function for it first.")).toBeOnTheScreen();
  });

  it("is a wedding on hold", async () => {
    await open(DRAFTED, leadMe(), onHold);
    expect(screen.getByText("The wedding is on hold")).toBeOnTheScreen();
    expect(screen.queryByTestId("menu-share")).toBeNull();
    expect(screen.getByTestId("menu-add-course")).toBeOnTheScreen();
  });

  it("is being put away, which only the Project Manager undoes", async () => {
    const lead = await open(AWAY);
    expect(screen.getByRole("button", { name: "Bring it back" })).toBeOnTheScreen();
    expect(screen.queryByTestId("menu-edit")).toBeNull();
    await lead.unmount();
    await open(AWAY, teamMe("VC"));
    expect(screen.getByTestId("menu-put-away-note")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Bring it back" })).toBeNull();
  });
});

describe("one that cannot be shown", () => {
  const page = <MenuScreen projectId={WEDDING_ID} menuId={WITH_FAMILY.id} />;
  const NOT_FOUND = "We couldn’t find this menu";

  it("reads the same whether it is gone, not theirs, or the guests are off", async () => {
    const gone = menusApi(leadMe(), [], {
      [`/projects-admin/weddings/${WEDDING_ID}/menus/${WITH_FAMILY.id}`]: () =>
        failure("not_found", 404),
    });
    for (const api of [gone, menusApi(teamMe("FA")), menusApi(priyasMe())]) {
      const view = await renderWithApi(page, api.fetch);
      expect(await screen.findByText(NOT_FOUND)).toBeOnTheScreen();
      await view.unmount();
    }
  });
});
