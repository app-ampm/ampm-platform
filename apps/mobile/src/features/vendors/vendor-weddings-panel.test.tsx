import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import { WEDDING_ID } from "../weddings/weddings.test-utils";
import { VendorScreen } from "./vendor-screen";
import {
  DAYS_ID,
  failure,
  FRAMES,
  FRAMES_ID,
  ok,
  PHOTOGRAPHY_ID,
  renderWithApi,
  TODAY,
  vendorsApi,
  weddingsMe,
} from "./vendors.test-utils";

/* "Work with us" on a vendor's page: the weddings it was offered for, and what AMPM has with it there (D-330, D-335). */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <VendorScreen vendorId={FRAMES_ID} />;

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("the weddings they were offered for", () => {
  const PHOTOGRAPHY = { id: PHOTOGRAPHY_ID, name: "Photography" };
  const theirs = {
    id: "018f0000-0000-7000-8000-000000110001",
    wedding: { id: WEDDING_ID, name: "Ananya & Kabir" },
    category: PHOTOGRAPHY,
    function: null,
    from: "2027-02-12",
    to: "2027-02-14",
    status: "selected",
    isPresented: true,
  };
  const elsewhere = {
    ...theirs,
    id: "018f0000-0000-7000-8000-000000110002",
    wedding: { id: "018f0000-0000-7000-8000-0000000e0009", name: "Tara & Dev" },
    function: { id: DAYS_ID, name: "Sangeet", functionDate: "2027-03-05" },
    from: "2027-03-05",
    to: "2027-03-05",
    status: "option",
    isPresented: false,
  };
  const routes = {
    [`${FRAMES}/weddings`]: () => ok({ items: [elsewhere, theirs], nextCursor: null }),
  };

  it("say what for, when and where it stands, and open only where the person works", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["VC"], ON_IT), routes).fetch);
    const panel = within(await screen.findByTestId("vendor-weddings"));
    expect(await panel.findByText("Photography, Sangeet. 5 March 2027")).toBeOnTheScreen();
    expect(panel.getByText("Not sent yet")).toBeOnTheScreen();
    expect(panel.getByText("Photography. 12 to 14 February 2027")).toBeOnTheScreen();
    expect(panel.getByText("Chosen")).toBeOnTheScreen();
    expect(panel.queryByRole("link", { name: /^Tara & Dev/ })).toBeNull();
    await fireEvent.press(panel.getByRole("link", { name: /^Ananya & Kabir/ }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/vendors/[optionId]",
      params: { projectId: WEDDING_ID, optionId: theirs.id },
    });
  });

  it("say what is signed, agreed and paid, for who may know it, and that a contract is missing", async () => {
    const rupees = (amount: number) => ({ minor: amount * 100, currency: "INR" });
    const signed = { ...theirs, status: "contracted", contract: "signed", cost: rupees(640_000) };
    const items = [
      { ...elsewhere, status: "selected", contract: "none", cost: null, paid: rupees(0) },
      { ...signed, paid: rupees(320_000) },
    ];
    const api = vendorsApi(weddingsMe(["SA"]), {
      [`${FRAMES}/weddings`]: () => ok({ items, nextCursor: null }),
    });
    await renderWithApi(page, api.fetch);
    const panel = within(await screen.findByTestId("vendor-weddings"));
    expect(await panel.findByText("Contract signed")).toBeOnTheScreen();
    expect(panel.getByText("We pay ₹6,40,000, ₹3,20,000 paid")).toBeOnTheScreen();
    expect(panel.getByText("No contract yet")).toBeOnTheScreen();
    expect(
      panel.getByLabelText(/^Ananya & Kabir, .*Contract signed, We pay ₹6,40,000, ₹3,20,000 paid$/),
    ).toBeOnTheScreen();
  });

  it("say so when there are none", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["VC"])).fetch);
    expect(await screen.findByText("Not offered for a wedding yet.")).toBeOnTheScreen();
  });

  it("leave the rest of the page there when they could not be read", async () => {
    const failing = { [`${FRAMES}/weddings`]: () => failure("internal", 500) };
    await renderWithApi(page, vendorsApi(weddingsMe(["VC"]), failing).fetch);
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Monsoon Frames" })).toBeOnTheScreen();
  });
});
