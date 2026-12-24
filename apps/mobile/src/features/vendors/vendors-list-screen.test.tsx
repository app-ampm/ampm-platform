import { pendingFetch } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { VendorsListScreen } from "./vendors-list-screen";
import {
  COPPER_ID,
  copperListed,
  failure,
  FRAMES_ID,
  framesUnrated,
  ok,
  PHOTOGRAPHY_ID,
  renderWithApi,
  TODAY,
  VENDORS,
  vendorsApi,
  weddingsMe,
  written,
  type WeddingsApi,
} from "./vendors.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

// The window's width decides between the table and a phone's rows.
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const NONE = { items: [], nextCursor: null };
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

/** What the list last asked for. */
const lastAsked = ({ sent }: WeddingsApi): string =>
  sent
    .filter(({ path }) => path === VENDORS)
    .at(-1)
    ?.query.toString() ?? "";

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the list", () => {
  it("shows what each does, where, AMPM's rating and where AMPM stands, and opens them", async () => {
    await renderWithApi(<VendorsListScreen />, vendorsApi(weddingsMe(["VC"])).fetch);
    const table = await screen.findByTestId("vendors-table");
    for (const words of ["Monsoon Frames", "Photography, Videography", "Udaipur", "5 of 5"]) {
      expect(within(table).getByText(words)).toBeOnTheScreen();
    }
    expect(within(table).getByText("First choice")).toBeOnTheScreen();
    expect(within(table).getByText("New to us")).toBeOnTheScreen();
    expect(await screen.findByRole("header", { name: "2 vendors" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(/^Monsoon Frames, Photography/));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/vendors/[vendorId]",
      params: { vendorId: FRAMES_ID },
    });
  });

  it("is a row each on a phone", async () => {
    mockWindow.width = 390;
    await renderWithApi(<VendorsListScreen />, vendorsApi(weddingsMe(["VC"])).fetch);
    const row = await screen.findByTestId(`vendor-row-${COPPER_ID}`);
    expect(within(row).getByText("All of Rajasthan")).toBeOnTheScreen();
    expect(screen.queryByTestId("vendors-table")).toBeNull();
  });

  describe("what they do for AMPM (D-335)", () => {
    const WORK = "/vendors-admin/work";
    const next = {
      wedding: { id: COPPER_ID, name: "Ananya & Kabir" },
      date: "2027-02-12",
      contract: "unsigned",
    };
    const routes = {
      [WORK]: () =>
        ok({
          items: [
            { vendorId: FRAMES_ID, weddings: 11, next },
            { vendorId: COPPER_ID, weddings: 0, next: null },
          ],
        }),
    };

    it("is three columns, and a line on a phone", async () => {
      const api = vendorsApi(weddingsMe(["VC"]), routes);
      await renderWithApi(<VendorsListScreen />, api.fetch);
      const table = within(await screen.findByTestId("vendors-table"));
      for (const words of ["Weddings", "Next job", "Contract", "12 Feb", "Not signed"]) {
        expect(await table.findByText(words)).toBeOnTheScreen();
      }
      expect(table.getByText("11")).toBeOnTheScreen();
      expect(
        table.getByLabelText(/11 weddings with us, next 12 Feb, contract not signed/),
      ).toBeOnTheScreen();
      await screen.unmount();
      mockWindow.width = 390;
      await renderWithApi(<VendorsListScreen />, vendorsApi(weddingsMe(["VC"]), routes).fetch);
      const row = within(await screen.findByTestId(`vendor-row-${FRAMES_ID}`));
      expect(
        await row.findByText("11 weddings with us, next 12 Feb, contract not signed"),
      ).toBeOnTheScreen();
    });

    it("is not even asked for by someone who reads only their own weddings", async () => {
      const api = vendorsApi(weddingsMe(["PM"]), routes);
      await renderWithApi(<VendorsListScreen />, api.fetch);
      await screen.findByTestId("vendors-table");
      expect(screen.queryByText("Next job")).toBeNull();
      expect(api.sent.some(({ path }) => path === WORK)).toBe(false);
    });
  });

  it("has no rating, and no way to add or pick, for Sales", async () => {
    const api = vendorsApi(weddingsMe(["SM"]), {
      [VENDORS]: () => ok({ items: [framesUnrated], nextCursor: null }),
    });
    await renderWithApi(<VendorsListScreen />, api.fetch);
    await screen.findByTestId("vendors-table");
    expect(screen.queryByText("Our rating")).toBeNull();
    expect(screen.queryByTestId("vendors-add")).toBeNull();
    expect(screen.queryByTestId("vendors-pick")).toBeNull();
  });
});

describe("narrowing it", () => {
  it("asks the server for a search, a kind of work and where AMPM stands", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    await renderWithApi(<VendorsListScreen />, api.fetch);
    await screen.findByTestId("vendors-table");
    expect(lastAsked(api)).toBe("limit=50");
    await fireEvent.changeText(screen.getByTestId("vendors-search"), "udaipur");
    await waitFor(() => expect(lastAsked(api)).toContain("search=udaipur"));
    await fireEvent.press(await screen.findByLabelText(/^Photography, 1/));
    await waitFor(() => expect(lastAsked(api)).toContain(`categoryId=${PHOTOGRAPHY_ID}`));
    await press("vendors-filters-toggle");
    await press("vendors-filter-status");
    await press("vendors-filter-status-option-preferred");
    await waitFor(() => expect(lastAsked(api)).toContain("status=preferred"));
  });

  it("asks nobody about days who may not read them", async () => {
    await renderWithApi(<VendorsListScreen />, vendorsApi(weddingsMe(["SM"])).fetch);
    await press("vendors-filters-toggle");
    expect(await screen.findByTestId("vendors-filter-status")).toBeOnTheScreen();
    expect(screen.queryByTestId("vendors-filter-days")).toBeNull();
  });

  it("says when none match, and takes the filters off", async () => {
    const api = vendorsApi(weddingsMe(["VC"]), { [VENDORS]: () => ok(NONE) });
    await renderWithApi(<VendorsListScreen />, api.fetch);
    await screen.findByText("No vendors yet");
    await press("vendors-filters-toggle");
    await press("vendors-filter-status");
    await press("vendors-filter-status-option-blacklisted");
    expect(await screen.findByText("No vendors match")).toBeOnTheScreen();
    await press("vendors-filter-clear");
    expect(await screen.findByText("No vendors yet")).toBeOnTheScreen();
  });
});

describe("one status for many (AC-23.3)", () => {
  async function pickBoth() {
    await press("vendors-pick");
    await fireEvent.press(await screen.findByLabelText(/^Pick\. Copper Pot Caterers/));
    expect(screen.getByTestId("vendors-bulk-count")).toHaveTextContent("1 picked");
    expect(screen.getByLabelText(/^Picked\. Copper Pot Caterers/)).toBeOnTheScreen();
    await press("vendors-bulk-all");
    expect(screen.getByTestId("vendors-bulk-count")).toHaveTextContent("2 picked");
    await press("vendors-bulk-status");
    await press("vendors-bulk-status-option-active");
  }

  it("changes every one picked in a single request, then stops picking", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    await renderWithApi(<VendorsListScreen />, api.fetch);
    await screen.findByTestId("vendors-table");
    await pickBoth();
    expect(mockPush).not.toHaveBeenCalled();
    await press("vendors-bulk-change");
    expect(await screen.findByText("2 vendors changed to “Working with us”")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "POST",
        path: `${VENDORS}/status`,
        body: { vendorIds: [COPPER_ID, FRAMES_ID], status: "active" },
      }),
    ]);
    expect(screen.queryByTestId("vendors-bulk-bar")).toBeNull();
  });

  it("keeps what was picked when the server refuses", async () => {
    const refusal = "One of these vendors is no longer on the list. Look at the list again.";
    const api = vendorsApi(weddingsMe(["VC"]), {
      [`${VENDORS}/status`]: () => failure("not_found", 404, refusal),
    });
    await renderWithApi(<VendorsListScreen />, api.fetch);
    await screen.findByTestId("vendors-table");
    await pickBoth();
    await press("vendors-bulk-change");
    expect(await screen.findByText(refusal)).toBeOnTheScreen();
    expect(screen.getByTestId("vendors-bulk-count")).toHaveTextContent("2 picked");
  });

  it("cannot be sent with nobody picked or no status chosen", async () => {
    await renderWithApi(<VendorsListScreen />, vendorsApi(weddingsMe(["VC"])).fetch);
    await screen.findByTestId("vendors-table");
    await press("vendors-pick");
    expect(await screen.findByTestId("vendors-bulk-change")).toBeDisabled();
    await press("vendors-bulk-all");
    expect(screen.getByTestId("vendors-bulk-change")).toBeDisabled();
  });
});

describe("its other states", () => {
  it("loads", async () => {
    await renderWithApi(<VendorsListScreen />, pendingFetch);
    expect(screen.getByTestId("vendors-loading")).toBeOnTheScreen();
  });

  it("says the vendors open with the weddings while those are off", async () => {
    const api = vendorsApi(weddingsMe(["SA"], { features: [] }));
    await renderWithApi(<VendorsListScreen />, api.fetch);
    expect(await screen.findByTestId("vendors-off")).toBeOnTheScreen();
    expect(screen.queryByTestId("vendors-pick")).toBeNull();
  });

  it("reads one more page at a time", async () => {
    const api = vendorsApi(weddingsMe(["VC"]), {
      [VENDORS]: () => ok({ items: [copperListed], nextCursor: COPPER_ID }),
    });
    await renderWithApi(<VendorsListScreen />, api.fetch);
    await press("vendors-load-more");
    await waitFor(() => expect(lastAsked(api)).toContain(`cursor=${COPPER_ID}`));
  });

  it("offers another go when the list could not be read", async () => {
    const api = vendorsApi(weddingsMe(["VC"]), { [VENDORS]: () => failure("internal", 500) });
    await renderWithApi(<VendorsListScreen />, api.fetch);
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });
});
