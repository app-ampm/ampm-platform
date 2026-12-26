import type { ExternalVenue, MeResponse, WeddingHotel, WeddingPlaces } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import {
  destinationListItemFixture,
  hotelStaffViewFixture,
} from "../hotels-admin/hotels-admin.test-utils";
import { WeddingScreen } from "./wedding-screen";
import {
  failure,
  HOTEL_ID,
  JAIPUR_ID,
  ok,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  weddingsMe,
  written,
} from "./weddings.test-utils";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: mockReplace }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const WEDDING = `/projects-admin/weddings/${WEDDING_ID}`;
const id = (suffix: string): string => `018f0000-0000-7000-8000-0000000d${suffix}`;
const HAVELI_ID = id("0001");
const FORT_ID = id("0002");

const PALACE: WeddingHotel = {
  id: id("0011"),
  hotel: { id: HOTEL_ID, name: "Raj Niwas Palace", destinationName: "Jaipur" },
  role: "primary",
  notes: "Ask for the lake side",
  contacts: [
    {
      id: id("0021"),
      name: "Arjun Mehta",
      roleTitle: "Events manager",
      phone: "+919812345678",
      email: "arjun@example.com",
      isPrimary: true,
    },
  ],
};
const HAVELI: WeddingHotel = {
  id: id("0012"),
  hotel: { id: HAVELI_ID, name: "Amber Haveli", destinationName: "Jaipur" },
  role: "overflow",
  notes: null,
  contacts: [],
};
const LAWN: ExternalVenue = {
  id: id("0013"),
  name: "Ghat Side Lawn",
  address: "Ghat Road",
  capacity: 400,
  notes: null,
  contact: { name: "Meera Joshi", phone: "+912942345678" },
};
const BOTH: WeddingPlaces = { hotels: [PALACE, HAVELI], venues: [LAWN] };

/** The places' own routes over the wedding's; each write answers with what stands after it. */
const places = (now: WeddingPlaces = BOTH) => ({
  [`${WEDDING}/places`]: () => ok(now),
  [`${WEDDING}/hotels`]: () => ok(now),
  [`${WEDDING}/hotels/${HAVELI.id}`]: () => ok({ ...now, hotels: [PALACE] }),
  [`${WEDDING}/hotels/${PALACE.id}`]: () => ok(now),
  [`${WEDDING}/venues`]: () => ok(now),
  [`${WEDDING}/venues/${LAWN.id}`]: () => ok({ ...now, venues: [] }),
  "/hotels-admin/destinations": () =>
    ok({ items: [destinationListItemFixture({ id: JAIPUR_ID, name: "Jaipur" })] }),
  "/hotels-admin/hotels": () =>
    ok({
      items: [
        hotelStaffViewFixture({ id: HOTEL_ID, name: "Raj Niwas Palace", destinationId: JAIPUR_ID }),
        hotelStaffViewFixture({ id: FORT_ID, name: "Amber Fort", destinationId: JAIPUR_ID }),
      ],
      nextCursor: null,
    }),
});

/** On the wedding's team without running it. */
const ON_IT: Partial<MeResponse> = {
  memberships: [
    {
      projectId: WEDDING_ID,
      projectRole: "staff",
      clientSide: null,
      canViewFinance: false,
      canApprove: false,
      canReadIdentity: false,
    },
  ],
};

const page = <WeddingScreen projectId={WEDDING_ID} section="hotels" />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const choose = async (field: string, name: string) => {
  await press(field);
  await fireEvent.press(await screen.findByRole("radio", { name: new RegExp(name) }));
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockReplace.mockClear();
});

describe("the Hotels tab (TW-33, D-311)", () => {
  it.each([1440, 390])("shows the hotels and the other venues, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), places()).fetch);
    const palace = within(await screen.findByTestId(`hotel-${PALACE.id}`));
    expect(palace.getByText("Main hotel")).toBeOnTheScreen();
    expect(palace.getByText("Arjun Mehta, Events manager")).toBeOnTheScreen();
    expect(palace.getByRole("button", { name: "Call Arjun Mehta" })).toBeOnTheScreen();
    expect(palace.getByText("Ask for the lake side")).toBeOnTheScreen();
    expect(palace.getByText("Only the team sees this")).toBeOnTheScreen();
    const haveli = within(screen.getByTestId(`hotel-${HAVELI.id}`));
    expect(haveli.getByText("Extra rooms")).toBeOnTheScreen();
    const lawn = within(screen.getByTestId(`venue-${LAWN.id}`));
    expect(lawn.getByText("Ghat Road. Holds 400")).toBeOnTheScreen();
    expect(lawn.getByText("Meera Joshi")).toBeOnTheScreen();
  });

  it("lets the creative team look, without a contact or a button", async () => {
    const { contacts: _hidden, ...palace } = PALACE;
    const { contact: _kept, ...lawn } = LAWN;
    const me = weddingsMe(["CD"], ON_IT);
    const seen = places({ hotels: [palace], venues: [lawn] });
    await renderWithApi(page, weddingsApi(me, seen).fetch);
    expect(await screen.findByTestId(`hotel-${PALACE.id}`)).toBeOnTheScreen();
    for (const button of ["wedding-hotels-add", "wedding-venues-add", `hotel-${PALACE.id}-change`])
      expect(screen.queryByTestId(button)).toBeNull();
    expect(screen.queryByText(/Arjun/)).toBeNull();
  });

  it("lets the Hospitality Lead change a venue, and nothing else", async () => {
    const me = weddingsMe(["HL"], ON_IT);
    await renderWithApi(page, weddingsApi(me, places()).fetch);
    await press(`venue-${LAWN.id}-change`);
    expect(await screen.findByTestId("venue-submit")).toBeOnTheScreen();
    expect(screen.queryByTestId("venue-remove")).toBeNull();
    expect(screen.queryByTestId(`hotel-${PALACE.id}-change`)).toBeNull();
    expect(screen.queryByTestId("wedding-venues-add")).toBeNull();
  });

  it("has no Hotels tab for a role with no part in it", async () => {
    const sales = weddingsApi(weddingsMe(["SM"]), places());
    await renderWithApi(page, sales.fetch);
    expect(
      await screen.findByText("Where this wedding happens isn’t part of your role"),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Hotels")).toBeNull();
    expect(sales.sent.some(({ path }) => path === `${WEDDING}/places`)).toBe(false);
  });

  it("changes nothing on a finished wedding", async () => {
    const closed = { ...places(), [WEDDING]: () => ok(weddingFixture({ status: "closed" })) };
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), closed).fetch);
    await screen.findByTestId(`venue-${LAWN.id}`);
    expect(screen.queryByRole("button", { name: /^(Add|Change)/ })).toBeNull();
  });

  it("says when the places did not load", async () => {
    const routes = { ...places(), [`${WEDDING}/places`]: () => failure("internal_error", 500) };
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), routes).fetch);
    // Its title alone is on the card while it loads too, and that one goes.
    expect(await screen.findAllByRole("button", { name: /Try again/ })).toHaveLength(2);
    expect(screen.getByText("Other venues")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-hotels")).toBeNull();
  });
});

describe("a wedding's hotels", () => {
  it("adds one, offering only those not on it, for extra rooms", async () => {
    const api = weddingsApi(priyasMe(), places());
    await renderWithApi(page, api.fetch);
    await press("wedding-hotels-add");
    await press("hotel-submit");
    expect(await screen.findByText("Choose the hotel")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByText("Amber Fort, Jaipur"));
    expect(screen.queryByText("Raj Niwas Palace, Jaipur")).toBeNull();
    await press("hotel-submit");
    expect(await screen.findByText("Amber Fort is on this wedding")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        method: "POST",
        path: `${WEDDING}/hotels`,
        body: { hotelId: FORT_ID, role: "overflow", notes: null },
      },
    ]);
  });

  it("says so when every match is on the wedding already", async () => {
    const onlyPalace = [hotelStaffViewFixture({ id: HOTEL_ID, name: "Raj Niwas Palace" })];
    const routes = {
      ...places(),
      "/hotels-admin/hotels": () => ok({ items: onlyPalace, nextCursor: null }),
    };
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), routes).fetch);
    await press("wedding-hotels-add");
    expect(
      await screen.findByText("No more hotels in this place. Find one elsewhere by its name."),
    ).toBeOnTheScreen();
    await type("place-hotel-search", "raj");
    expect(
      await screen.findByText("Raj Niwas Palace is on this wedding already."),
    ).toBeOnTheScreen();
  });

  it("says what a new main hotel does to the old one before it is saved", async () => {
    const api = weddingsApi(weddingsMe(["HT"]), places());
    await renderWithApi(page, api.fetch);
    await press(`hotel-${HAVELI.id}-change`);
    await choose("hotel-role", "Main hotel");
    expect(await screen.findByTestId("hotel-role-note")).toHaveTextContent(
      "It takes over from Raj Niwas Palace, which stays on for extra rooms.",
    );
    await press("hotel-save");
    expect(await screen.findByText("Amber Haveli is saved")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "PATCH", path: `${WEDDING}/hotels/${HAVELI.id}`, body: { role: "primary" } },
    ]);
  });

  it("sends nothing when nothing changed", async () => {
    const api = weddingsApi(weddingsMe(["SA"]), places());
    await renderWithApi(page, api.fetch);
    await press(`hotel-${PALACE.id}-change`);
    await press("hotel-save");
    expect(written(api)).toEqual([]);
  });

  it("takes one off", async () => {
    const api = weddingsApi(weddingsMe(["SA"]), places());
    await renderWithApi(page, api.fetch);
    await press(`hotel-${HAVELI.id}-change`);
    await press("hotel-remove");
    expect(await screen.findByText("Amber Haveli is off this wedding")).toBeOnTheScreen();
    expect(screen.queryByTestId(`hotel-${HAVELI.id}`)).toBeNull();
    expect(written(api)).toMatchObject([
      { method: "DELETE", path: `${WEDDING}/hotels/${HAVELI.id}` },
    ]);
  });

  it("keeps the sheet open when the server refuses, and says why", async () => {
    const routes = {
      ...places(),
      [`${WEDDING}/hotels/${HAVELI.id}`]: () => failure("conflict", 409, "This wedding is closed"),
    };
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), routes).fetch);
    await press(`hotel-${HAVELI.id}-change`);
    await press("hotel-remove");
    expect(await screen.findByText("This wedding is closed")).toBeOnTheScreen();
    expect(screen.getByTestId("hotel-remove")).toBeOnTheScreen();
  });
});

describe("a venue outside the hotels", () => {
  it("is added by its name, once what was typed is right", async () => {
    const api = weddingsApi(weddingsMe(["SA"]), places());
    await renderWithApi(page, api.fetch);
    await press("wedding-venues-add");
    await type("venue-capacity", "lots");
    await press("venue-submit");
    expect(await screen.findByText("Give the venue a name")).toBeOnTheScreen();
    expect(screen.getByText("Enter a whole number, such as 400")).toBeOnTheScreen();
    await type("venue-name", "Jagdish Temple");
    await type("venue-capacity", "");
    await press("venue-submit");
    expect(await screen.findByText("Jagdish Temple is on this wedding")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "POST", path: `${WEDDING}/venues`, body: { name: "Jagdish Temple" } },
    ]);
  });

  it("sends only what an edit changed, and can be taken off", async () => {
    const api = weddingsApi(weddingsMe(["SA"]), {
      ...places(),
      [`${WEDDING}/venues/${LAWN.id}`]: () => ok(BOTH),
    });
    await renderWithApi(page, api.fetch);
    await press(`venue-${LAWN.id}-change`);
    await type("venue-capacity", "350");
    await press("venue-submit");
    expect(await screen.findByText("Ghat Side Lawn is saved")).toBeOnTheScreen();
    await press(`venue-${LAWN.id}-change`);
    await press("venue-remove");
    expect(await screen.findByText("Ghat Side Lawn is off this wedding")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "PATCH", path: `${WEDDING}/venues/${LAWN.id}`, body: { capacity: 350 } },
      { method: "DELETE", path: `${WEDDING}/venues/${LAWN.id}` },
    ]);
  });
});

describe("a wedding being set up without a hotel", () => {
  it("leads to the Hotels tab once the hotel is all that is left", async () => {
    const bare = { [WEDDING]: () => ok(weddingFixture({ status: "setup", primaryHotel: null })) };
    await renderWithApi(
      <WeddingScreen projectId={WEDDING_ID} />,
      weddingsApi(weddingsMe(["HT"]), bare).fetch,
    );
    const band = within(await screen.findByTestId("wedding-to-settle"));
    expect(band.getByText("The hotel.")).toBeOnTheScreen();
    expect(await screen.findByTestId("wedding-settle-hotel")).toBeOnTheScreen();
  });
});
