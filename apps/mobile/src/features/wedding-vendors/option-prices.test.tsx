import type { MeResponse } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  DRAFT,
  EARLIER_QUOTE,
  pricesApi,
  quoteFixture,
  QUOTES,
  withoutCost,
  WITH_THEM,
} from "../vendor-prices/vendor-prices.test-utils";
import { PHOTOGRAPHY_ID } from "../vendors/vendors.test-utils";
import { WeddingScreen } from "../weddings/wedding-screen";
import {
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { VendorOptionScreen } from "./vendor-option-screen";
import {
  CHOSEN,
  EVERY,
  NOT_SENT,
  ON_IT,
  WAITING,
  WEDDING_VENDORS,
} from "./wedding-vendors.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const tab = <WeddingScreen projectId={WEDDING_ID} section="vendors" />;
const vinay = (): MeResponse => weddingsMe(["VC"], ON_IT);
const PRICED = { versions: [WITH_THEM], quotes: [quoteFixture(), EARLIER_QUOTE] };
const photographers = async () =>
  within(await screen.findByTestId(`wedding-vendors-${PHOTOGRAPHY_ID}`));

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
});

describe("the vendors of a wedding side by side (Admin-VendorOptions, D-332)", () => {
  it.each([1440, 768])("compares their prices, quotes and margins, at %i", async (width) => {
    mockWindow.width = width;
    await renderWithApi(tab, pricesApi(vinay(), PRICED).fetch);
    const table = await photographers();
    for (const heading of ["Client pays", "Their quote", "Margin"]) {
      expect(await table.findByText(heading)).toBeOnTheScreen();
    }
    expect(await table.findByText("₹2,50,000")).toBeOnTheScreen();
    // The column's name, and where the price stands under it.
    expect(table.getAllByText("With the family")).toHaveLength(2);
    // The latest quote, and not the one before it.
    expect(table.getByText("₹2,00,000")).toBeOnTheScreen();
    expect(table.queryByText("₹2,40,000")).toBeNull();
    expect(table.getByText("20%")).toBeOnTheScreen();
    expect(table.getByText("No price yet")).toBeOnTheScreen();
  });

  it("says them in words on a phone", async () => {
    mockWindow.width = 390;
    await renderWithApi(tab, pricesApi(vinay(), PRICED).fetch);
    const rows = await photographers();
    expect(await rows.findByText("₹2,50,000")).toBeOnTheScreen();
    expect(rows.getByText("They ask ₹2,00,000")).toBeOnTheScreen();
    expect(rows.getByText("20% margin")).toBeOnTheScreen();
    expect(
      rows.getByRole("link", { name: /client pays ₹2,50,000, With the family/ }),
    ).toBeOnTheScreen();
  });

  it.each([1440, 390])("shows the creative team the family's price alone, at %i", async (width) => {
    mockWindow.width = width;
    const api = pricesApi(weddingsMe(["CD"], ON_IT), { versions: [withoutCost(DRAFT)] });
    await renderWithApi(tab, api.fetch);
    const list = await photographers();
    expect(await list.findByText(/₹2,50,000$/)).toBeOnTheScreen();
    // Neither a column of AMPM's own, nor a word on the page that says it has one.
    expect(screen.queryByText(/quote|margin|has a lock/i)).toBeNull();
    expect(api.sent.some(({ path }) => path === QUOTES)).toBe(false);
  });
});

describe("our pick (D-332)", () => {
  it("is marked on the one the team would choose", async () => {
    const options = EVERY.map((option) => ({ ...option, isPick: option.id === WAITING.id }));
    await renderWithApi(tab, pricesApi(vinay(), { options }).fetch);
    const list = await photographers();
    expect(await list.findByText("Our pick")).toBeOnTheScreen();
    expect(list.getAllByText("Our pick")).toHaveLength(1);
  });

  it("is chosen where the option is changed", async () => {
    const api = pricesApi(vinay(), { options: [NOT_SENT, CHOSEN] });
    const page = <VendorOptionScreen projectId={WEDDING_ID} optionId={NOT_SENT.id} />;
    await renderWithApi(page, api.fetch);
    await fireEvent.press(await screen.findByTestId("option-edit"));
    await fireEvent.press(await screen.findByTestId("option-is-pick"));
    await fireEvent.press(screen.getByTestId("option-submit"));
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        { method: "PATCH", path: `${WEDDING_VENDORS}/${NOT_SENT.id}`, body: { isPick: true } },
      ]),
    );
  });
});
