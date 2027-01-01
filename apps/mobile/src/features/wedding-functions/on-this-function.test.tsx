import type { MeResponse, VendorOptionItem } from "@ampm/core";

import { failure, ok, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  AGREED,
  AWAY,
  DESIGNS,
  designFixture,
  listed,
} from "../wedding-designs/wedding-designs.test-utils";
import {
  CHOSEN,
  optionFixture,
  TURNED_DOWN,
  WAITING,
  WEDDING_VENDORS,
} from "../wedding-vendors/wedding-vendors.test-utils";
import {
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  weddingsMe,
} from "../weddings/weddings.test-utils";
import { OnThisFunction } from "./on-this-function";
import { BRUNCH, HALDI, ON_IT, SANGEET } from "./wedding-functions.test-utils";

/* The vendors and designs that are for one function, on its own page (D-314); its menus are in `menu-links.test`. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const forIt = { id: SANGEET.id, name: "Sangeet", functionDate: SANGEET.functionDate };
const VENDORS: readonly VendorOptionItem[] = [
  { ...WAITING, function: forIt },
  { ...TURNED_DOWN, function: forIt },
  // For the whole wedding, so on no function's page.
  CHOSEN,
  optionFixture({ id: WAITING.id.replace("0002", "0009"), function: { ...forIt, id: HALDI.id } }),
];
const ofIt = { id: SANGEET.id, name: "Sangeet", typeKey: "sangeet" };
const STAGE = { ...AGREED, title: "The stage", function: ofIt };
const PUT_AWAY = { ...AWAY, title: "The old stage", function: ofIt };

const lists: Readonly<Record<string, Route>> = {
  [WEDDING_VENDORS]: () => ok({ items: VENDORS, approvers: [] }),
  [DESIGNS]: () => ok({ items: [STAGE, PUT_AWAY, designFixture({ function: null })].map(listed) }),
};
const show = (me: MeResponse, routes = lists, fn = SANGEET) => {
  const api = weddingsApi(me, routes);
  return renderWithApi(<OnThisFunction wedding={weddingFixture()} fn={fn} />, api.fetch).then(
    () => api,
  );
};

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

it("has the vendors and designs that are for it, each with where it stands and the way to it", async () => {
  await show(weddingsMe(["VC"], ON_IT));
  const panel = within(await screen.findByTestId("on-this-function"));
  await panel.findByText("The stage");
  const rows = panel.getAllByRole("link").map((row) => row.props.accessibilityLabel as string);
  expect(rows).toEqual([
    "Second Shutter, Photography, Waiting for them",
    expect.stringMatching(/^The stage, Design, Approved /),
  ]);
  await fireEvent.press(panel.getByText("Second Shutter"));
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/weddings/[projectId]/vendors/[optionId]",
    params: { projectId: WEDDING_ID, optionId: WAITING.id },
  });
  await fireEvent.press(panel.getByText("The stage"));
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/weddings/[projectId]/designs/[designId]",
    params: { projectId: WEDDING_ID, designId: STAGE.id },
  });
});

it("asks for no list the reader may not open, and is left out where there is nothing", async () => {
  const api = await show(weddingsMe(["FA"], ON_IT), lists, BRUNCH);
  await waitFor(() => expect(api.sent.length).toBeGreaterThan(0));
  expect(screen.queryByTestId("on-this-function")).toBeNull();
  expect(api.sent.map(({ path }) => path)).not.toContain(DESIGNS);
});

it("says when part of it did not load, and reads that again", async () => {
  let isDown = true;
  await show(weddingsMe(["VC"], ON_IT), {
    ...lists,
    [DESIGNS]: () => (isDown ? failure("internal_error", 500) : ok({ items: [listed(STAGE)] })),
  });
  expect(await screen.findByText("Some of it didn’t load.")).toBeOnTheScreen();
  expect(screen.getByText("Second Shutter")).toBeOnTheScreen();
  isDown = false;
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("The stage")).toBeOnTheScreen();
  expect(screen.queryByText("Some of it didn’t load.")).toBeNull();
});
