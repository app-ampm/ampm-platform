import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { VendorScreen } from "../vendors/vendor-screen";
import { FRAMES, FRAMES_ID, ok, PHOTOGRAPHY_ID, vendorsApi } from "../vendors/vendors.test-utils";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import { renderWithApi, TODAY, WEDDING_ID, weddingsMe } from "../weddings/weddings.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const page = <VendorScreen vendorId={FRAMES_ID} />;

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("what they asked us, wedding by wedding (TW-61, D-332)", () => {
  const theirs = {
    id: "018f0000-0000-7000-8000-000000120001",
    optionId: "018f0000-0000-7000-8000-000000110001",
    wedding: { id: WEDDING_ID, name: "Ananya & Kabir" },
    category: { id: PHOTOGRAPHY_ID, name: "Photography" },
    function: null,
    versionNumber: 2,
    amount: { minor: 52_500_000, currency: "INR" },
    receivedOn: "2026-11-02",
  };
  const elsewhere = {
    ...theirs,
    id: "018f0000-0000-7000-8000-000000120002",
    wedding: { id: "018f0000-0000-7000-8000-0000000e0009", name: "Tara & Dev" },
    versionNumber: 1,
  };

  it("shows each on the team's own panel, and opens those of the person's weddings", async () => {
    const items = [theirs, elsewhere];
    const routes = { [`${FRAMES}/quotes`]: () => ok({ items, nextCursor: null }) };
    await renderWithApi(page, vendorsApi(weddingsMe(["VC"], ON_IT), routes).fetch);
    const panel = within(await screen.findByTestId("vendor-asked"));
    expect(panel.getByText("What they asked us. Only the team sees this")).toBeOnTheScreen();
    expect(await panel.findByText("₹5,25,000, version 2")).toBeOnTheScreen();
    expect(panel.getByText("Tara & Dev. Photography. Came 2 November 2026")).toBeOnTheScreen();
    expect(panel.queryByRole("link", { name: /Tara & Dev/ })).toBeNull();
    await fireEvent.press(panel.getByRole("link", { name: /Ananya & Kabir/ }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/vendors/[optionId]",
      params: { projectId: WEDDING_ID, optionId: theirs.optionId },
    });
  });

  it("says so when there are none", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["VC"])).fetch);
    expect(await screen.findByText("No quote from them yet.")).toBeOnTheScreen();
  });
});
