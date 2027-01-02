import { failure } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { AGREED, PRICES } from "../vendor-prices/vendor-prices.test-utils";
import { CONTRACTS } from "../wedding-contracts/wedding-contracts.test-utils";
import { BILLS } from "../wedding-payments/wedding-payments.test-utils";
import { VendorOptionScreen } from "../wedding-vendors/vendor-option-screen";
import { CHOSEN, ON_IT } from "../wedding-vendors/wedding-vendors.test-utils";
import {
  ok,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";
import { deliveryApi, FRAMES_BILL, WITH_FRAMES } from "./vendor-delivery.test-utils";

/* What AMPM has on paper with a vendor the family chose, on its page of the wedding (TW-63, D-335). */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <VendorOptionScreen projectId={WEDDING_ID} optionId={CHOSEN.id} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const papers = async () => within(await screen.findByTestId("vendor-papers"));
const asked = ({ sent }: WeddingsApi, path: string) => sent.some((each) => each.path === path);
const vinay = () => weddingsMe(["VC"], ON_IT);

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

it.each([1440, 390])(
  "shows only this vendor's, marked as the team's alone, at %i",
  async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, deliveryApi(vinay()).fetch);
    const panel = await papers();
    expect(panel.getByText("Our papers with them. The family never sees this")).toBeOnTheScreen();
    expect(await panel.findByText("Photographs of the whole wedding")).toBeOnTheScreen();
    expect(await panel.findByText(/MF-12/)).toBeOnTheScreen();
    expect(panel.getByText("₹1,20,000 asked for, ₹60,000 paid")).toBeOnTheScreen();
    expect(panel.queryByText(/Marigold|Flowers/)).toBeNull();
  },
);

it("is not even asked for by someone who reads neither", async () => {
  const api = deliveryApi(weddingsMe(["HL"], ON_IT));
  await renderWithApi(page, api.fetch);
  await screen.findByTestId("vendor-delivery");
  expect(asked(api, `${CONTRACTS}/suppliers`)).toBe(false);
  expect(asked(api, BILLS)).toBe(false);
  expect(screen.queryByTestId("vendor-papers")).toBeNull();
});

it("is not there before the family chose them", async () => {
  const api = deliveryApi(vinay(), { ...CHOSEN, status: "shortlisted" });
  await renderWithApi(page, api.fetch);
  await screen.findByRole("header", { name: "Monsoon Frames" });
  expect(asked(api, `${CONTRACTS}/suppliers`)).toBe(false);
  expect(screen.queryByTestId("vendor-papers")).toBeNull();
});

it("keeps the invoices there when the contracts could not be read", async () => {
  const routes = { [`${CONTRACTS}/suppliers`]: () => failure("internal", 500) };
  await renderWithApi(page, deliveryApi(vinay(), CHOSEN, { routes }).fetch);
  const panel = await papers();
  expect(await panel.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
  expect(await panel.findByText(/MF-12/)).toBeOnTheScreen();
});

describe("writing one down from here", () => {
  const agreed = { ...AGREED, optionId: CHOSEN.id };
  const routes = { [PRICES]: () => ok({ items: [agreed] }) };

  it("begins a contract with the vendor, what it is for and what AMPM pays", async () => {
    const api = deliveryApi(vinay(), CHOSEN, { contracts: [], bills: [], routes });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText(/^No contract yet\./)).toBeOnTheScreen();
    await press("vendor-contracts-add");
    expect(await screen.findByDisplayValue("Photography")).toBeOnTheScreen();
    expect(screen.getByDisplayValue("200000")).toBeOnTheScreen();
    await waitFor(() =>
      expect(screen.getByTestId("contract-vendor-of-wedding")).toHaveTextContent(/Monsoon Frames/),
    );
    expect(screen.queryByTestId("contract-vendor")).toBeNull();
    await press("contract-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      path: `${CONTRACTS}/suppliers`,
      body: {
        supplier: { party: "vendor", optionId: CHOSEN.id },
        title: "Photography",
        cost: agreed.cost,
      },
    });
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, contractId: WITH_FRAMES.id } }),
    );
  });

  it("begins an invoice from them, and can be from somebody else after all", async () => {
    const api = deliveryApi(vinay(), CHOSEN, { bills: [] });
    await renderWithApi(page, api.fetch);
    await press("vendor-bills-add");
    await waitFor(() =>
      expect(screen.getByTestId("bill-vendor-of-wedding")).toHaveTextContent(/Monsoon Frames/),
    );
    await press("bill-vendor-of-wedding");
    await press("bill-vendor-of-wedding-option-else");
    await press("bill-save");
    expect(await screen.findByText("Say who the vendor is")).toBeOnTheScreen();
    await type("bill-vendor", "A second studio");
    expect(screen.queryByText("Say who the vendor is")).toBeNull();
    expect(written(api)).toEqual([]);
  });

  it("has the vendors' list in its place while they are read, so the cursor starts there", async () => {
    const api = deliveryApi(vinay(), CHOSEN, { bills: [] });
    await renderWithApi(page, api.fetch);
    await press("vendor-bills-add");
    expect(screen.getByTestId("bill-vendor-of-wedding")).toBeEnabled();
    expect(screen.queryByTestId("bill-vendor")).toBeNull();
  });

  it("is not offered to the wedding's Project Manager, who keeps neither", async () => {
    await renderWithApi(page, deliveryApi(priyasMe(), CHOSEN, { bills: [FRAMES_BILL] }).fetch);
    await screen.findByTestId("vendor-delivery");
    expect(screen.queryByTestId("vendor-contracts-add")).toBeNull();
    expect(screen.queryByTestId("vendor-bills-add")).toBeNull();
  });
});
