import type { MeResponse, VendorOptionItem } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { failure, ok } from "../vendors/vendors.test-utils";
import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import { VendorOptionScreen } from "../wedding-vendors/vendor-option-screen";
import { NOT_SENT, ON_IT, WAITING } from "../wedding-vendors/wedding-vendors.test-utils";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsMe,
  written,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";
import {
  AGREED,
  DRAFT,
  LINE,
  PRICES,
  pricesApi,
  quoteFixture,
  QUOTES,
  SECOND_DRAFT,
  TO_CHANGE,
  WITH_THEM,
  withoutCost,
} from "./vendor-prices.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useIsFocused: () => true,
  usePreventRemove: () => () => undefined,
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const pageOf = ({ id }: VendorOptionItem) => (
  <VendorOptionScreen projectId={WEDDING_ID} optionId={id} />
);
const page = pageOf(WAITING);
const vinay = (): MeResponse => weddingsMe(["VC"], ON_IT);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const panel = async () => within(await screen.findByTestId("vendor-price"));
const asked = ({ sent }: WeddingsApi, path: string) => sent.some((each) => each.path === path);
/** What there is to do about the price, in order: "editor" is a draft in its own fields. */
const offered = () =>
  ["editor", "share", "answer", "write", "take-back"].filter(
    (each) => screen.queryByTestId(`price-${each}`) !== null,
  );

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("what the family pays for a vendor (TW-39, D-332)", () => {
  it.each([1440, 390])("shows a draft in its fields over those before it, at %i", async (width) => {
    mockWindow.width = width;
    const versions = [SECOND_DRAFT, TO_CHANGE];
    await renderWithApi(page, pricesApi(vinay(), { versions }).fetch);
    const price = await panel();
    expect(price.getByTestId("price-title")).toHaveDisplayValue("Photography");
    expect(price.getByTestId("price-amount")).toHaveDisplayValue("240000");
    // What it costs is in those fields already, so no second box says it.
    expect(price.getByTestId("price-internal")).toBeOnTheScreen();
    expect(screen.queryByTestId("price-cost-shown")).toBeNull();
    // What they said of version 1 is never written over (AC-09.2).
    const before = within(price.getByTestId("price-earlier"));
    expect(before.getByText("Rhea Sharma asked for changes on 5 November.")).toBeOnTheScreen();
    expect(before.getByText("“Without the album, please”")).toBeOnTheScreen();
  });

  it.each([1440, 390])("shows one the family has, and what it leaves us, at %i", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, pricesApi(vinay(), { versions: [WITH_THEM] }).fetch);
    const price = await panel();
    expect(price.getByTestId("price-shown")).toHaveTextContent("₹2,50,000");
    expect(price.getByTestId("price-status")).toHaveTextContent("With the family");
    expect(price.getByText("Photography. Version 1")).toBeOnTheScreen();
    const cost = within(screen.getByTestId("price-cost-shown"));
    expect(cost.getByText("Cost and margin. The family never sees this")).toBeOnTheScreen();
    expect(cost.getByLabelText("Our cost: ₹2,00,000")).toBeOnTheScreen();
    expect(cost.getByLabelText("Margin: ₹50,000, 20%")).toBeOnTheScreen();
    expect(
      screen.getByText("That version can’t change. A new price means a new version."),
    ).toBeOnTheScreen();
  });

  it("keeps the cost from the creative team, and doesn't ask for the quotes", async () => {
    const api = pricesApi(weddingsMe(["CD"], ON_IT), { versions: [withoutCost(WITH_THEM)] });
    await renderWithApi(page, api.fetch);
    expect((await panel()).getByTestId("price-shown")).toHaveTextContent("₹2,50,000");
    // Nor a box, a heading or a word that would say there is one.
    expect(screen.queryByTestId("price-cost-shown")).toBeNull();
    expect(screen.queryByTestId("vendor-quotes")).toBeNull();
    expect(screen.queryByText(/margin|our cost|quote|never sees this/i)).toBeNull();
    expect(asked(api, QUOTES)).toBe(false);
  });

  it("says so and tries again when it did not load, with the rest of the page there", async () => {
    const answers = [failure("internal", 500), ok({ items: [WITH_THEM] })];
    const routes = { [PRICES]: () => answers.shift() ?? failure("internal", 500) };
    await renderWithApi(page, pricesApi(vinay(), { routes }).fetch);
    const retry = await screen.findByRole("button", { name: /Try again/ });
    expect(screen.getByRole("header", { name: "Second Shutter" })).toBeOnTheScreen();
    await fireEvent.press(retry);
    expect((await panel()).getByTestId("price-shown")).toBeOnTheScreen();
  });

  it("opens the line of the budget it is for", async () => {
    await renderWithApi(page, pricesApi(vinay(), { versions: [AGREED] }).fetch);
    await press("price-line");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/budget/[lineId]",
      params: { projectId: WEDDING_ID, lineId: LINE.id },
    });
  });
});

describe("who may do what with it (permission-matrix §5.8)", () => {
  it.each([
    ["the Vendor Coordinator, with a draft", vinay, DRAFT, ["editor", "share"]],
    ["the Vendor Coordinator, while they decide", vinay, WITH_THEM, ["write", "take-back"]],
    ["the Project Manager, with a draft", priyasMe, DRAFT, ["editor", "share"]],
    ["the Project Manager, while they decide", priyasMe, WITH_THEM, ["answer", "take-back"]],
    ["the Creative Director", () => weddingsMe(["CD"], ON_IT), withoutCost(DRAFT), []],
    ["Finance", () => weddingsMe(["FA"]), DRAFT, []],
  ])("%s", async (_who, me, version, expected) => {
    await renderWithApi(page, pricesApi(me(), { versions: [version] }).fetch);
    await panel();
    await waitFor(() => expect(offered()).toEqual(expected));
  });

  it("shares nothing of a vendor the family doesn't know of, nor while the wedding is on hold", async () => {
    const draft = { ...DRAFT, optionId: NOT_SENT.id };
    await renderWithApi(pageOf(NOT_SENT), pricesApi(vinay(), { versions: [draft] }).fetch);
    expect((await panel()).getByText(/Send Copper Pot to the family first/)).toBeOnTheScreen();
    expect(offered()).toEqual(["editor"]);
  });

  it("waits while the wedding is on hold", async () => {
    const hold = { reason: "A payment", clientMessage: null, statusBefore: "approvals" } as const;
    const held = weddingFixture({ status: "on_hold", hold });
    const routes = { [`/projects-admin/weddings/${WEDDING_ID}`]: () => ok(held) };
    await renderWithApi(page, pricesApi(vinay(), { versions: [DRAFT], routes }).fetch);
    await panel();
    expect(offered()).toEqual(["editor"]);
  });
});

describe("writing it", () => {
  it("starts from the vendor's quote, and says what it would leave us", async () => {
    const api = pricesApi(vinay(), { quotes: [quoteFixture()] });
    await renderWithApi(page, api.fetch);
    await press("price-write");
    await press("price-save");
    expect(await screen.findByText("Enter the amount")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("price-amount", "250000");
    await type("price-inclusions", "Two photographers\n An album ");
    expect(screen.getByTestId("price-margin")).toHaveTextContent("Leaves us 20%");
    await press("price-save");
    expect(await screen.findByText("The price is saved")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        method: "POST",
        path: PRICES,
        body: {
          optionId: WAITING.id,
          title: "Photography",
          inclusions: ["Two photographers", "An album"],
          amount: rupees(250_000),
          cost: rupees(200_000),
          quoteId: quoteFixture().id,
        },
      },
    ]);
  });

  it("goes on from what they asked to change", async () => {
    const api = pricesApi(vinay(), { versions: [TO_CHANGE] });
    await renderWithApi(page, api.fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Write version 2" }));
    await type("price-amount", "240000");
    await press("price-save");
    await screen.findByText("The price is saved");
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      body: { amount: rupees(240_000), inclusions: ["Two photographers", "An album"] },
    });
  });

  it("lets a Project Manager change a draft, and not what it costs us", async () => {
    const api = pricesApi(priyasMe(), { versions: [DRAFT] });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByTestId("price-title")).toBeOnTheScreen();
    expect(screen.queryByTestId("price-internal")).toBeNull();
    await type("price-description", "For the sangeet alone");
    // What is typed is saved before it can be shared.
    expect(offered()).toEqual(["editor"]);
    await press("price-save");
    await screen.findByText("The price is saved");
    expect(written(api)).toMatchObject([
      {
        method: "PATCH",
        path: `${PRICES}/${DRAFT.id}`,
        body: { description: "For the sangeet alone" },
      },
    ]);
    expect(Object.keys(written(api)[0]?.body ?? {})).toEqual(["description"]);
  });
});

describe("a version that is being begun", () => {
  it("is left again without a word, and the last one stands", async () => {
    const api = pricesApi(vinay(), { versions: [TO_CHANGE] });
    await renderWithApi(page, api.fetch);
    await press("price-write");
    expect(await screen.findByTestId("price-editor")).toBeOnTheScreen();
    await press("price-cancel");
    expect(await screen.findByTestId("price-shown")).toHaveTextContent("₹2,50,000");
    expect(written(api)).toEqual([]);
  });
});
