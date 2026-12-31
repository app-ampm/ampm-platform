import type { MeResponse } from "@ampm/core";

import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, waitFor } from "../../test/render";
import { AccountsListScreen } from "./accounts-list-screen";
import { accountViewFixture, ok, renderWithApi, staffMeFixture } from "./accounts.test-utils";

/* The client accounts in the team's new look (D-358): the search, the status chips, a table on the page. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

let mockWidth = 1440;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 900, scale: 2, fontScale: 1 }),
}));

async function open(width: number, roles: MeResponse["roles"] = ["SM"]) {
  mockWidth = width;
  const me = staffMeFixture(roles);
  const asked: URLSearchParams[] = [];
  await renderWithApi(
    <InNewLook me={me} window={width < 768 ? "phone" : "desktop"}>
      <AccountsListScreen />
    </InNewLook>,
    (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/me") return Promise.resolve(ok(me));
      asked.push(url.searchParams);
      return Promise.resolve(ok({ items: [accountViewFixture()], nextCursor: null }));
    },
  );
  await screen.findByText("The Sharma wedding");
  return asked;
}

beforeEach(() => mockPush.mockClear());

it("narrows the table to a status from its chips, and shows everyone again", async () => {
  const asked = await open(1440);
  await fireEvent.press(screen.getByTestId("accounts-status-suspended"));
  await waitFor(() => expect(asked.at(-1)?.get("status")).toBe("suspended"));
  await fireEvent.press(screen.getByTestId("accounts-status-everyone"));
  await waitFor(() => expect(asked.at(-1)?.has("status")).toBe(false));
});

it("has the search open on a phone", async () => {
  const asked = await open(390);
  await fireEvent.changeText(screen.getByTestId("accounts-search"), "sharma");
  await waitFor(() => expect(asked.at(-1)?.get("q")).toBe("sharma"));
});

it.each([1440, 390])("leads Sales to the saved hotels, %i wide", async (width) => {
  await open(width);
  await fireEvent.press(await screen.findByLabelText("Saved hotels"));
  expect(mockPush).toHaveBeenCalledWith("/leads/saved-hotels");
});

it("leaves the saved hotels to the menu of whoever has them there", async () => {
  await open(1440, ["HT"]);
  await waitFor(() => expect(screen.queryByLabelText("Saved hotels")).toBeNull());
});
