import type { MeResponse } from "@ampm/core";

import { failure } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { EARLIER_QUOTE, quoteFixture, QUOTES } from "../vendor-prices/vendor-prices.test-utils";
import { BUDGET, FLOWERS, HALL, LIGHTS, rupees } from "../wedding-budget/wedding-budget.test-utils";
import { onBothWeddings } from "../tasks/tasks.test-utils";
import { WAITING, WEDDING_VENDORS } from "../wedding-vendors/wedding-vendors.test-utils";
import { WeddingScreen } from "../weddings/wedding-screen";
import {
  HOTEL_ID,
  ok,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import {
  CONTRACTS,
  contractsApi,
  PLANNING,
  WITH_FLORIST,
  WITH_PALACE,
} from "./wedding-contracts.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const PLACE_ID = "018f0000-0000-7000-8000-0000000d00a1";

const page = <WeddingScreen projectId={WEDDING_ID} section="contracts" />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const inside = async (testID: string) => within(await screen.findByTestId(testID));

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("a wedding's contracts (D-324)", () => {
  it.each([1440, 390])("stand under who they are with, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, contractsApi(weddingsMe(["SA"])).fetch);
    const client = await inside("contracts-client");
    expect(await client.findByText("Planning the wedding")).toBeOnTheScreen();
    expect(client.getByText("₹24,00,000")).toBeOnTheScreen();
    const hotel = await inside("contracts-hotel");
    expect(await hotel.findByText("Raj Niwas Palace")).toBeOnTheScreen();
    expect(hotel.getByText(/12 to 14 February 2027$/)).toBeOnTheScreen();
    expect(hotel.getByText("Sent, not signed")).toBeOnTheScreen();
    expect(hotel.getByText(/₹8,20,000$/)).toBeOnTheScreen();
    expect((await inside("contracts-vendor")).getByText("Marigold Lane")).toBeOnTheScreen();
  });

  it("opens one", async () => {
    await renderWithApi(page, contractsApi(weddingsMe(["SA"])).fetch);
    await fireEvent.press(await screen.findByRole("link", { name: /Raj Niwas Palace/ }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/contracts/[contractId]",
      params: { projectId: WEDDING_ID, contractId: WITH_PALACE.id },
    });
  });

  it("says that a list could not be read, and tries again", async () => {
    let isDown = true;
    const routes = {
      [`${CONTRACTS}/client`]: () =>
        isDown ? failure("internal", 500) : ok({ items: [PLANNING] }),
    };
    await renderWithApi(page, contractsApi(weddingsMe(["SA"]), { routes }).fetch);
    const again = await screen.findByRole("button", { name: /try again/i });
    isDown = false;
    await fireEvent.press(again);
    expect(await screen.findByText("Planning the wedding")).toBeOnTheScreen();
  });
});

describe("whose contracts each role reads and writes (permission-matrix §5.7)", () => {
  const shown = () =>
    ["client", "hotel", "vendor"].filter((party) => screen.queryByTestId(`contracts-${party}`));
  /** Whom they can begin one with: the only side there is, or those the sheet lets them choose from. */
  const offered = async (): Promise<readonly string[]> => {
    if (!screen.queryByTestId("contract-new")) return [];
    await press("contract-new");
    const sheet = await inside("contract-sheet");
    const sides = ["The client", "A hotel", "A vendor"].filter((name) =>
      sheet.queryByRole("tab", { name }),
    );
    return sides.length > 0 ? sides : [sheet.getByRole("header").props.children as string];
  };

  it.each<[string, MeResponse, readonly string[], readonly string[]]>([
    [
      "the Super Admin",
      weddingsMe(["SA"]),
      ["client", "hotel", "vendor"],
      ["The client", "A hotel", "A vendor"],
    ],
    ["Finance", weddingsMe(["FA"]), ["client", "hotel", "vendor"], ["A contract with the client"]],
    ["their Project Manager", priyasMe(), ["client", "hotel", "vendor"], []],
    ["the hotel team", weddingsMe(["HT"]), ["hotel"], ["A contract with a hotel"]],
    ["the vendor team", weddingsMe(["VC"]), ["vendor"], ["A contract with a vendor"]],
    ["Sales", weddingsMe(["SM"]), ["client"], []],
  ])("%s", async (_, me, reads, writes) => {
    const api = contractsApi(me);
    await renderWithApi(page, api.fetch);
    await screen.findByTestId("wedding-contracts");
    expect(shown()).toEqual(reads);
    expect(await offered()).toEqual(writes);
    const asked = api.sent.map(({ path }) => path).filter((path) => path.startsWith(CONTRACTS));
    expect(asked.includes(`${CONTRACTS}/client`)).toBe(reads.includes("client"));
    expect(asked.includes(`${CONTRACTS}/suppliers`)).toBe(
      reads.some((party) => party !== "client"),
    );
  });

  it("is no page for someone who reads none, and asks for none", async () => {
    const api = contractsApi(weddingsMe(["CD"]));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Contracts aren’t part of your role")).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Contracts" })).toBeNull();
    expect(api.sent.some(({ path }) => path.startsWith(CONTRACTS))).toBe(false);
  });

  it("leaves the budget alone for someone who writes none", async () => {
    const api = contractsApi(weddingsMe(["SM"]));
    await renderWithApi(page, api.fetch);
    await screen.findByText("Planning the wedding");
    expect(api.sent.some(({ path }) => path.startsWith(BUDGET))).toBe(false);
  });

  it("writes none once the wedding is finished", async () => {
    const closed = {
      [`/projects-admin/weddings/${WEDDING_ID}`]: () => ok(weddingFixture({ status: "closed" })),
    };
    await renderWithApi(page, contractsApi(weddingsMe(["SA"]), { routes: closed }).fetch);
    await screen.findByText("Planning the wedding");
    expect(await offered()).toEqual([]);
  });
});

describe("what the vendors asked for, on the same page (AContracts)", () => {
  const routes = {
    [QUOTES]: () => ok({ items: [EARLIER_QUOTE, quoteFixture()] }),
    [WEDDING_VENDORS]: () => ok({ items: [WAITING], approvers: [] }),
  };

  it.each([1440, 390])("lists the latest first, each a way to its vendor, at %i", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, contractsApi(weddingsMe(["SA"]), { routes }).fetch);
    const quotes = await inside("contracts-quotes");
    const latest = await quotes.findByRole("link", { name: /^Second Shutter, quote 2, ₹2,00,000/ });
    expect(quotes.getAllByRole("link")[0]).toBe(latest);
    expect(quotes.getByText("₹2,00,000, good until 31 December")).toBeOnTheScreen();
    await fireEvent.press(latest);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/vendors/[optionId]",
      params: { projectId: WEDDING_ID, optionId: WAITING.id },
    });
  });

  it.each([
    ["Sales", "SM"],
    ["the hotel team", "HT"],
  ] as const)("is nothing %s is told of, nor asked for", async (_who, role) => {
    const api = contractsApi(weddingsMe([role]), { routes });
    await renderWithApi(page, api.fetch);
    await screen.findByTestId("contracts-ours");
    expect(screen.getByRole("header", { name: "Contracts" })).toBeOnTheScreen();
    expect(screen.queryByText(/quote/i)).toBeNull();
    expect(api.sent.some(({ path }) => path === QUOTES)).toBe(false);
  });
});

describe("writing one", () => {
  it("needs who it is with, what for and how much, then opens its page", async () => {
    const api = contractsApi(onBothWeddings(weddingsMe(["VC"])), { suppliers: [] });
    await renderWithApi(page, api.fetch);
    await press("contract-new");
    await press("contract-submit");
    expect(await screen.findByText("Say who the vendor is")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("contract-vendor", "Marigold Lane");
    await type("contract-title", "Flowers for the sangeet");
    await type("contract-amount", "300000");
    await press(`contract-line-${FLOWERS.id}`);
    await press("contract-submit");
    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "POST",
        path: `${CONTRACTS}/suppliers`,
        body: {
          title: "Flowers for the sangeet",
          startDate: null,
          endDate: null,
          internalNotes: null,
          supplier: { party: "vendor", name: "Marigold Lane" },
          cost: rupees(300_000),
          lineIds: [FLOWERS.id],
        },
      }),
    ]);
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, contractId: WITH_FLORIST.id } }),
    );
  });

  it("offers only lines bought from that side which no other contract pays for", async () => {
    await renderWithApi(page, contractsApi(weddingsMe(["SA"])).fetch);
    await press("contract-new");
    await fireEvent.press(await screen.findByRole("tab", { name: "A vendor" }));
    const lines = await inside("contract-lines");
    expect(await lines.findByTestId(`contract-line-${LIGHTS.id}`)).toBeOnTheScreen();
    for (const taken of [FLOWERS, HALL]) {
      expect(lines.queryByTestId(`contract-line-${taken.id}`)).toBeNull();
    }
  });

  it("offers the wedding's own hotels", async () => {
    const palace = { id: HOTEL_ID, name: "Raj Niwas Palace", destinationName: "Jaipur" };
    const main = { id: PLACE_ID, hotel: palace, role: "primary", notes: null, contacts: [] };
    const places = { hotels: [main], venues: [] };
    const routes = { [`/projects-admin/weddings/${WEDDING_ID}/places`]: () => ok(places) };
    await renderWithApi(page, contractsApi(weddingsMe(["HT"]), { routes }).fetch);
    await press("contract-new");
    await screen.findByText("Choose one");
    await press("contract-hotel");
    expect(await screen.findByRole("radio", { name: /Raj Niwas Palace/ })).toBeOnTheScreen();
  });

  it("leaves its lines to others where the writer does not read the budget", async () => {
    const api = contractsApi(weddingsMe(["VC"]));
    await renderWithApi(page, api.fetch);
    await press("contract-new");
    const lines = await inside("contract-lines");
    expect(lines.getByText(/^Someone who works on this wedding’s budget/)).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path.startsWith(BUDGET))).toBe(false);
  });

  it("asks the client's for no line of the budget", async () => {
    const api = contractsApi(weddingsMe(["FA"]));
    await renderWithApi(page, api.fetch);
    await press("contract-new");
    expect(await screen.findByTestId("contract-title")).toBeOnTheScreen();
    expect(screen.queryByTestId("contract-lines")).toBeNull();
    await type("contract-title", "Planning the wedding");
    await type("contract-amount", "2400000");
    await press("contract-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: `${CONTRACTS}/client`,
      body: { amount: rupees(2_400_000) },
    });
  });
});
