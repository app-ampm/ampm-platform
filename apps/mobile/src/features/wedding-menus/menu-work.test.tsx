import type { MenuCourses, MenuDetail } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { SANGEET } from "../wedding-functions/wedding-functions.test-utils";
import {
  failure,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";
import { MenuScreen } from "./menu-screen";
import {
  AWAY,
  dish,
  DRAFTED,
  FIRST,
  leadMe,
  menuFixture,
  MENUS,
  menusApi,
  NOT_WRITTEN,
  SECOND,
  teamMe,
  versionFixture,
  WITH_FAMILY,
} from "./wedding-menus.test-utils";

/* What is done with a menu on its own page (TW-35, D-379): each button, and what it sends. */

const mockBack = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack, replace: jest.fn(), canGoBack: () => true }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const choose = async (testID: string, name: string) => {
  await press(testID);
  await fireEvent.press(await screen.findByRole("radio", { name }));
};
/** Presses the button of that name in the sheet, which comes after the page's own. */
const confirm = async (name: string) => {
  const last = (await screen.findAllByRole("button", { name })).at(-1);
  if (last) await fireEvent.press(last);
};
const own = ({ id }: MenuDetail) => `${MENUS}/${id}`;
const ofDraft = `${own(DRAFTED)}/versions/${versionFixture().id}`;
/** What was sent, as "METHOD path" with its body. */
const sentBy = (api: WeddingsApi) =>
  written(api).map(({ method, path, body }) => [`${method} ${path}`, body]);
const savedCourses = (api: WeddingsApi, courses: MenuCourses) =>
  waitFor(() => expect(sentBy(api)).toEqual([[`PATCH ${ofDraft}`, { courses }]]));

async function open(menu: MenuDetail, api = menusApi(leadMe(), [menu])) {
  await renderWithApi(<MenuScreen projectId={WEDDING_ID} menuId={menu.id} />, api.fetch);
  await screen.findByRole("header", { name: menu.title });
  return api;
}

beforeEach(() => {
  setToday(TODAY);
  mockBack.mockClear();
});

describe("its versions", () => {
  it("begin with nothing on them", async () => {
    const api = await open(NOT_WRITTEN);
    await fireEvent.press(screen.getByRole("button", { name: "Start version 1" }));
    await type("menu-summary", " Something light ");
    await press("line-submit");
    expect(await screen.findByText("Version 1 is started")).toBeOnTheScreen();
    expect(sentBy(api)).toEqual([
      [`POST ${own(NOT_WRITTEN)}/versions`, { summary: "Something light", courses: [] }],
    ]);
  });

  it("go on from the dishes there were", async () => {
    const api = await open(WITH_FAMILY);
    await press("menu-start");
    expect(await screen.findByText(/^It begins with the dishes of version 2\./)).toBeOnTheScreen();
    await press("line-submit");
    await waitFor(() => expect(written(api)[0]?.body).toEqual({ summary: null, courses: SECOND }));
  });

  it("have a line about them, which sends nothing when it stays", async () => {
    const api = await open(DRAFTED);
    await press("menu-write-line");
    await press("line-submit");
    await waitFor(() => expect(screen.queryByTestId("line-submit")).toBeNull());
    expect(written(api)).toEqual([]);
    await press("menu-write-line");
    await type("menu-summary", "Royal Rajasthani, lighter");
    await press("line-submit");
    await waitFor(() =>
      expect(sentBy(api)).toEqual([[`PATCH ${ofDraft}`, { summary: "Royal Rajasthani, lighter" }]]),
    );
  });
});

describe("a draft's courses", () => {
  it("get one more with its dishes, one on each line", async () => {
    const api = await open(DRAFTED);
    await press("menu-add-course");
    await press("dishes-submit");
    expect(await screen.findByText("Name the course")).toBeOnTheScreen();
    await type("dishes-course", "Late night");
    await type("dishes-text", "Maggi\nEgg bhurji - Green chilli");
    await fireEvent.press(screen.getByRole("tab", { name: "Non-veg" }));
    await press("dishes-submit");
    const late = [
      dish("Maggi", { food: "non_veg" }),
      dish("Egg bhurji", { food: "non_veg", description: "Green chilli" }),
    ];
    await savedCourses(api, [...FIRST, { name: "Late night", dishes: late }]);
    expect(await screen.findByText("Late night is on the menu")).toBeOnTheScreen();
  });

  it("take more dishes where they are", async () => {
    const api = await open(DRAFTED);
    await press("course-0-add");
    expect(await screen.findByRole("header", { name: "Add to To start" })).toBeOnTheScreen();
    expect(screen.queryByTestId("dishes-course")).toBeNull();
    await type("dishes-text", "Dahi ke kebab");
    await press("dishes-submit");
    const [start, ...rest] = FIRST;
    await savedCourses(api, [
      { name: "To start", dishes: [...start!.dishes, dish("Dahi ke kebab")] },
      ...rest,
    ]);
    expect(await screen.findByText("To start has 1 more dish")).toBeOnTheScreen();
  });

  it("have a dish changed, marked and moved", async () => {
    const api = await open(DRAFTED);
    await fireEvent.press(screen.getByRole("button", { name: "Change Kadhi pakora, veg" }));
    await type("dish-description", "No onion or garlic");
    await press("dish-mark-jain");
    await choose("dish-place", "First");
    await press("dish-submit");
    const [start, dinner, sweet] = FIRST;
    const kadhi = dish("Kadhi pakora", { description: "No onion or garlic", marks: ["jain"] });
    await savedCourses(api, [
      start!,
      { name: "Dinner", dishes: [kadhi, dinner!.dishes[0]!, dinner!.dishes[2]!] },
      sweet!,
    ]);
  });

  it("have a dish moved to the end of another course", async () => {
    const api = await open(DRAFTED);
    await press("course-1-dish-2");
    await choose("dish-course", "To start");
    await press("dish-submit");
    const [start, dinner, sweet] = FIRST;
    await savedCourses(api, [
      { name: "To start", dishes: [...start!.dishes, dish("Naan")] },
      { name: "Dinner", dishes: dinner!.dishes.slice(0, 2) },
      sweet!,
    ]);
  });

  it("lose a dish, and a course with all of its own", async () => {
    const api = await open(DRAFTED);
    await press("course-2-dish-0");
    await press("dish-remove");
    const [start, dinner, sweet] = FIRST;
    await savedCourses(api, [start!, dinner!, { name: "Sweet", dishes: [sweet!.dishes[1]!] }]);
    expect(await screen.findByText("Jalebi is off the menu")).toBeOnTheScreen();
    await press("course-1-edit");
    expect(await screen.findByText("It goes with its 3 dishes.")).toBeOnTheScreen();
    await press("course-remove");
    await waitFor(() => expect(written(api)[1]?.body).toEqual({ courses: [start, sweet] }));
  });

  it("are called something else, and put somewhere else", async () => {
    const api = await open(DRAFTED);
    await press("course-2-edit");
    await type("course-name", "dinner");
    await press("course-submit");
    expect(await screen.findByText("The menu has another course of this name")).toBeOnTheScreen();
    await type("course-name", "Mithai");
    await choose("course-place", "First");
    await press("course-submit");
    const [start, dinner, sweet] = FIRST;
    await savedCourses(api, [{ ...sweet!, name: "Mithai" }, start!, dinner!]);
  });

  it("stay as they were when the server refuses, and the sheet stays open", async () => {
    const said = "The family has seen this version, so it takes no change.";
    const api = menusApi(leadMe(), [DRAFTED], { [ofDraft]: () => failure("conflict", 409, said) });
    await open(DRAFTED, api);
    await press("course-1-dish-2");
    await type("dish-name", "Roomali roti");
    await press("dish-submit");
    expect(await screen.findByText(said)).toBeOnTheScreen();
    expect(screen.getByTestId("dish-name")).toHaveDisplayValue("Roomali roti");
  });
});

describe("with the family", () => {
  it("shares a draft, saying what stays with the team (AC-09.1)", async () => {
    const api = await open(DRAFTED);
    await press("menu-share");
    expect(
      await screen.findByText(/^They see all 6 dishes, .*What a plate costs stays with the team\./),
    ).toBeOnTheScreen();
    await confirm("Ask for their yes");
    expect(await screen.findByText("The family is asked about Sangeet dinner")).toBeOnTheScreen();
    expect(sentBy(api)).toEqual([[`POST ${ofDraft}/share`, {}]]);
  });

  it("takes back what they have, once it is sure", async () => {
    const api = await open(WITH_FAMILY);
    await press("menu-take-back");
    await screen.findByText("Take version 2 back?");
    await confirm("Take it back");
    const version = WITH_FAMILY.versions[0]!.id;
    await waitFor(() =>
      expect(sentBy(api)).toEqual([
        [`POST ${own(WITH_FAMILY)}/versions/${version}/withdraw`, undefined],
      ]),
    );
  });

  it("lets the Vendor Coordinator write one, but not show it or take it back", async () => {
    const api = menusApi(teamMe("VC"), [DRAFTED, WITH_FAMILY]);
    await open(DRAFTED, api);
    expect(screen.getByTestId("menu-add-course")).toBeOnTheScreen();
    expect(screen.queryByTestId("menu-share")).toBeNull();
    expect(screen.queryByTestId("menu-put-away")).toBeNull();
  });
});

describe("the menu itself", () => {
  it("changes only what was changed", async () => {
    const api = await open(DRAFTED);
    await press("menu-edit");
    await type("menu-plate", "3600");
    await choose("menu-cook", "The hotel");
    await press("menu-submit");
    await waitFor(() =>
      expect(sentBy(api)).toEqual([
        [
          `PATCH ${own(DRAFTED)}`,
          { catererId: null, platePrice: { minor: 360_000, currency: "INR" } },
        ],
      ]),
    );
  });

  it("stays with its function once the family was shown it", async () => {
    await open(WITH_FAMILY);
    await press("menu-edit");
    expect(await screen.findByTestId("menu-function")).toBeDisabled();
    expect(
      screen.getByText(/^The family was shown it for this one, so another function needs/),
    ).toBeOnTheScreen();
  });

  it("is put away and brought back", async () => {
    const api = await open(AWAY);
    await fireEvent.press(screen.getByRole("button", { name: "Bring it back" }));
    expect(await screen.findByText("The first dinner is back")).toBeOnTheScreen();
    expect(sentBy(api)).toEqual([[`POST ${own(AWAY)}/reopen`, undefined]]);
  });

  it("asks before it is put away, and tells whom it is with", async () => {
    const api = await open(WITH_FAMILY);
    await press("menu-put-away");
    await screen.findByText("Put Wedding dinner away?");
    await confirm("Put it away");
    await waitFor(() =>
      expect(sentBy(api)).toEqual([[`POST ${own(WITH_FAMILY)}/close`, undefined]]),
    );
  });

  it("is deleted by a Super Admin alone, and goes back to the list", async () => {
    const menu = menuFixture({ ...DRAFTED, function: { ...DRAFTED.function, name: SANGEET.name } });
    const api = await open(menu, menusApi(teamMe("SA"), [menu]));
    await press("menu-delete");
    await confirm("Delete the menu");
    await waitFor(() => expect(sentBy(api)).toEqual([[`DELETE ${own(menu)}`, undefined]]));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
  });
});
