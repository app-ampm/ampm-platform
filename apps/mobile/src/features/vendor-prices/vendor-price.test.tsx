import type { MeResponse, VendorOptionItem } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { failure, ok } from "../vendors/vendors.test-utils";
import {
  APPROVALS_PATH,
  answered,
  PALACE,
} from "../wedding-approvals/wedding-approvals.test-utils";
import { BUDGET, budgetOf, HALL, rupees } from "../wedding-budget/wedding-budget.test-utils";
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
  PHOTOS_CATEGORY,
  PRICES,
  pricesApi,
  quoteFixture,
  QUESTION_ID,
  QUOTES,
  SECOND_DRAFT,
  TO_CHANGE,
  WITH_THEM,
  withoutCost,
} from "./vendor-prices.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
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
const choose = async (testID: string, name: RegExp) => {
  await press(testID);
  await fireEvent.press(await screen.findByRole("radio", { name }));
};
const panel = async () => within(await screen.findByTestId("vendor-price"));
const asked = ({ sent }: WeddingsApi, path: string) => sent.some((each) => each.path === path);
/** Which of the price's buttons there are, in order. */
const buttons = () =>
  ["share", "edit", "answer", "write", "take-back"].filter(
    (each) => screen.queryByTestId(`price-${each}`) !== null,
  );

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("what the family pays for a vendor (TW-39, D-332)", () => {
  it.each([1440, 390])("shows the newest version and those before it, at %i", async (width) => {
    mockWindow.width = width;
    const versions = [SECOND_DRAFT, TO_CHANGE];
    await renderWithApi(page, pricesApi(vinay(), { versions }).fetch);
    const price = await panel();
    expect(price.getByTestId("price-shown")).toHaveTextContent("₹2,40,000");
    expect(price.getByTestId("price-status")).toHaveTextContent("Draft");
    expect(price.getByText("Photography. Version 2")).toBeOnTheScreen();
    expect(price.getByTestId("price-cost-shown")).toHaveTextContent(/Our cost ₹2,00,000/);
    // What they said of version 1 is never written over (AC-09.2).
    const before = within(price.getByTestId("price-earlier"));
    expect(before.getByText("Rhea Sharma asked for changes on 5 Nov.")).toBeOnTheScreen();
    expect(before.getByText("“Without the album, please”")).toBeOnTheScreen();
  });

  it("keeps the cost from the creative team, and doesn't ask for the quotes", async () => {
    const api = pricesApi(weddingsMe(["CD"], ON_IT), { versions: [withoutCost(WITH_THEM)] });
    await renderWithApi(page, api.fetch);
    expect((await panel()).getByTestId("price-shown")).toHaveTextContent("₹2,50,000");
    expect(screen.queryByTestId("price-cost-shown")).toBeNull();
    expect(screen.queryByTestId("vendor-quotes")).toBeNull();
    expect(asked(api, QUOTES)).toBe(false);
  });

  it("says so and tries again when it did not load, with the rest of the page there", async () => {
    const answers = [failure("internal", 500), ok({ items: [DRAFT] })];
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
    ["the Vendor Coordinator, with a draft", vinay, DRAFT, ["share", "edit"]],
    ["the Vendor Coordinator, while they decide", vinay, WITH_THEM, ["write", "take-back"]],
    ["the Project Manager, with a draft", priyasMe, DRAFT, ["share", "edit"]],
    ["the Project Manager, while they decide", priyasMe, WITH_THEM, ["answer", "take-back"]],
    ["the Creative Director", () => weddingsMe(["CD"], ON_IT), withoutCost(DRAFT), []],
    ["Finance", () => weddingsMe(["FA"]), DRAFT, []],
  ])("%s", async (_who, me, version, expected) => {
    await renderWithApi(page, pricesApi(me(), { versions: [version] }).fetch);
    await panel();
    await waitFor(() => expect(buttons()).toEqual(expected));
  });

  it("shares nothing of a vendor the family doesn't know of, nor while the wedding is on hold", async () => {
    const draft = { ...DRAFT, optionId: NOT_SENT.id };
    await renderWithApi(pageOf(NOT_SENT), pricesApi(vinay(), { versions: [draft] }).fetch);
    expect((await panel()).getByText(/Send Copper Pot to the family first/)).toBeOnTheScreen();
    expect(buttons()).toEqual(["edit"]);
  });

  it("waits while the wedding is on hold", async () => {
    const hold = { reason: "A payment", clientMessage: null, statusBefore: "approvals" } as const;
    const held = weddingFixture({ status: "on_hold", hold });
    const routes = { [`/projects-admin/weddings/${WEDDING_ID}`]: () => ok(held) };
    await renderWithApi(page, pricesApi(vinay(), { versions: [DRAFT], routes }).fetch);
    await panel();
    expect(buttons()).toEqual(["edit"]);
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
    await press("price-edit");
    expect(await screen.findByTestId("price-title")).toBeOnTheScreen();
    expect(screen.queryByTestId("price-internal")).toBeNull();
    await type("price-description", "For the sangeet alone");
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

describe("sharing it with the family (AC-09.2)", () => {
  it("asks for their yes, with the likely place in the budget chosen already", async () => {
    const api = pricesApi(vinay(), { versions: [DRAFT] });
    await renderWithApi(page, api.fetch);
    await press("price-share");
    expect(await screen.findByText("A new line in Photography")).toBeOnTheScreen();
    expect(
      screen.getByText(/^They’re asked to say yes to ₹2,50,000 for Second Shutter/),
    ).toBeOnTheScreen();
    await press("share-price-submit");
    expect(
      await screen.findByText("The family is asked about Second Shutter’s price"),
    ).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        path: `${PRICES}/${DRAFT.id}/share`,
        body: { budget: { categoryId: PHOTOS_CATEGORY.id } },
      },
    ]);
  });

  it("puts it on a line of the budget instead, which they choose a vendor for", async () => {
    const api = pricesApi(vinay(), { versions: [DRAFT] });
    await renderWithApi(page, api.fetch);
    await press("price-share");
    await choose("share-price-place", /Band and sound/);
    expect(await screen.findByText(/so they choose one of them$/)).toBeOnTheScreen();
    // What was agreed with another vendor takes no second price.
    await press("share-price-place");
    expect(screen.queryByRole("radio", { name: /Dinner for the sangeet/ })).toBeNull();
  });

  it("leaves what moves the whole budget too far to a Super Admin", async () => {
    const agreed = rupees(100_000);
    const line = { ...HALL, id: LINE.id, estimate: agreed, approved: agreed, agreed };
    const routes = { [BUDGET]: () => ok(budgetOf([line])) };
    const versions = [SECOND_DRAFT, AGREED];
    await renderWithApi(page, pricesApi(priyasMe(), { versions, routes }).fetch);
    await press("price-share");
    expect(await screen.findByText("A Super Admin has to ask this")).toBeOnTheScreen();
    expect(screen.getByText(/they agreed to stands\.$/)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "A Super Admin asks this one" })).toBeDisabled();
  });

  it("shows why the server refuses it, and stays open", async () => {
    const refused = () => failure("conflict", 409, "Another vendor was agreed for that line");
    const routes = { [`${PRICES}/${DRAFT.id}/share`]: refused };
    await renderWithApi(page, pricesApi(vinay(), { versions: [DRAFT], routes }).fetch);
    await press("price-share");
    await screen.findByText("A new line in Photography");
    await press("share-price-submit");
    expect(await screen.findByText("Another vendor was agreed for that line")).toBeOnTheScreen();
    expect(screen.getByTestId("share-price-submit")).toBeOnTheScreen();
  });
});

describe("while they decide", () => {
  it("takes it back, after asking", async () => {
    const api = pricesApi(vinay(), { versions: [WITH_THEM] });
    await renderWithApi(page, api.fetch);
    await press("price-take-back");
    const sheet = within(await screen.findByTestId("price-take-back-sheet"));
    await fireEvent.press(sheet.getByRole("button", { name: "Take it back" }));
    expect(await screen.findByText("The price is taken back")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([{ path: `${PRICES}/${WITH_THEM.id}/withdraw` }]);
  });

  it("writes down a yes given on a call", async () => {
    const question = {
      ...PALACE,
      id: QUESTION_ID,
      recordType: "vendor_proposal",
      title: "Second Shutter: Photography",
      hotel: null,
      amount: WITH_THEM.amount,
      opens: { entityType: "vendor_assignment", entityId: WAITING.id },
    };
    const path = `${APPROVALS_PATH}/${QUESTION_ID}`;
    const yes = { ...question, status: "approved", answers: [answered()] };
    const routes = { [path]: () => ok(question), [`${path}/decision`]: () => ok(yes) };
    const api = pricesApi(priyasMe(), { versions: [WITH_THEM], routes });
    await renderWithApi(page, api.fetch);
    await press("price-answer");
    await choose("answer-who", /Ananya/);
    await type("answer-note", "On a call at noon");
    await fireEvent.press(await screen.findByRole("button", { name: "Record Ananya’s yes" }));
    expect(await screen.findByText("Ananya’s yes is written down")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { path: `${path}/decision`, body: { decision: "approved", comment: "On a call at noon" } },
    ]);
  });
});
