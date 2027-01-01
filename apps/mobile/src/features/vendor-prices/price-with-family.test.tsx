import type { MeResponse } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { failure, ok } from "../vendors/vendors.test-utils";
import {
  APPROVALS_PATH,
  answered,
  PALACE,
} from "../wedding-approvals/wedding-approvals.test-utils";
import { BUDGET, budgetOf, HALL, rupees } from "../wedding-budget/wedding-budget.test-utils";
import { VendorOptionScreen } from "../wedding-vendors/vendor-option-screen";
import { ON_IT, WAITING } from "../wedding-vendors/wedding-vendors.test-utils";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import {
  AGREED,
  DRAFT,
  LINE,
  PHOTOS_CATEGORY,
  PRICES,
  pricesApi,
  QUESTION_ID,
  SECOND_DRAFT,
  WITH_THEM,
} from "./vendor-prices.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useIsFocused: () => true,
  usePreventRemove: () => () => undefined,
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <VendorOptionScreen projectId={WEDDING_ID} optionId={WAITING.id} />;
const vinay = (): MeResponse => weddingsMe(["VC"], ON_IT);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const choose = async (testID: string, name: RegExp) => {
  await press(testID);
  await fireEvent.press(await screen.findByRole("radio", { name }));
};

beforeEach(() => setToday(TODAY));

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
