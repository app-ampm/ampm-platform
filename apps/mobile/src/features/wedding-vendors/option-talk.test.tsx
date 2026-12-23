import type { VendorOptionItem } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen } from "../../test/render";
import { failure, ok } from "../vendors/vendors.test-utils";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { VendorOptionScreen } from "./vendor-option-screen";
import {
  NOT_SENT,
  ON_IT,
  optionsApi,
  TURNED_DOWN,
  WAITING,
  WEDDING_VENDORS,
} from "./wedding-vendors.test-utils";

/* What a family and AMPM say to each other about a vendor, on the team's page of it (D-333). */

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const COMMENT = {
  id: "018f0000-0000-7000-8000-000000110401",
  body: "Can they stay until one?",
  author: { name: "Rhea Sharma", side: "client" },
  createdAt: "2026-11-05T06:30:00.000Z",
};
const talkOf = ({ id }: VendorOptionItem) => `${WEDDING_VENDORS}/${id}/comments`;
const field = `option-talk-${WAITING.id}-write`;
const pageOf = ({ id }: VendorOptionItem) => (
  <VendorOptionScreen projectId={WEDDING_ID} optionId={id} />
);

beforeEach(() => setToday(TODAY));

it("shows that the family wrote, what they asked, and sends the reply", async () => {
  const waiting = { ...WAITING, isAwaitingReply: true };
  const reply = {
    ...COMMENT,
    id: WAITING.id,
    body: "Yes",
    author: { name: "Vinay", side: "ampm" },
  };
  const routes = {
    [talkOf(waiting)]: (init?: RequestInit) =>
      ok(init?.method === "POST" ? reply : { items: [COMMENT], nextCursor: null }),
  };
  const api = optionsApi(weddingsMe(["VC"], ON_IT), [waiting], { routes });
  await renderWithApi(pageOf(waiting), api.fetch);
  expect(await screen.findByText("Can they stay until one?")).toBeOnTheScreen();
  expect(screen.getByTestId("option-they-wrote")).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByTestId(`${field}-field`), " Yes ");
  await fireEvent.press(screen.getByTestId(`${field}-send`));
  expect(written(api)).toMatchObject([{ path: talkOf(waiting), body: { body: "Yes" } }]);
  expect(await screen.findByTestId(`${field}-field`)).toHaveDisplayValue("");
});

it("keeps what was written when it doesn't go", async () => {
  const routes = {
    [talkOf(WAITING)]: (init?: RequestInit) =>
      init?.method === "POST"
        ? failure("conflict", 409, "This wedding is closed")
        : ok({ items: [], nextCursor: null }),
  };
  await renderWithApi(pageOf(WAITING), optionsApi(priyasMe(), [WAITING], { routes }).fetch);
  expect(await screen.findByText(/^Nothing said yet\./)).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByTestId(`${field}-field`), "Yes");
  await fireEvent.press(screen.getByTestId(`${field}-send`));
  expect(await screen.findByText("This wedding is closed")).toBeOnTheScreen();
  expect(screen.getByTestId(`${field}-field`)).toHaveDisplayValue("Yes");
});

it("says so and tries again when it did not load", async () => {
  const routes = { [talkOf(WAITING)]: () => failure("internal", 500) };
  await renderWithApi(pageOf(WAITING), optionsApi(priyasMe(), [WAITING], { routes }).fetch);
  await screen.findByTestId("option-talk");
  expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
});

it("is only read once the vendor is off the wedding", async () => {
  await renderWithApi(pageOf(TURNED_DOWN), optionsApi(priyasMe()).fetch);
  expect(await screen.findByText(/^This vendor is off the wedding/)).toBeOnTheScreen();
  expect(screen.queryByPlaceholderText("Write to the family")).toBeNull();
});

it.each([
  ["before the family was shown them", NOT_SENT, priyasMe()],
  ["for one who has no part in it", WAITING, weddingsMe(["HL"], ON_IT)],
])("isn't there %s", async (_when, option, me) => {
  const api = optionsApi(me, [option]);
  await renderWithApi(pageOf(option), api.fetch);
  expect(await screen.findByRole("header", { name: option.vendor.name })).toBeOnTheScreen();
  expect(screen.queryByTestId("option-talk")).toBeNull();
  expect(api.sent.some(({ path }) => path === talkOf(option))).toBe(false);
});
