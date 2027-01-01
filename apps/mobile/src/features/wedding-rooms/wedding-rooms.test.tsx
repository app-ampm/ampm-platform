import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  renderWithApi,
  TODAY,
  weddingFixture,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { WeddingRooms } from "./wedding-rooms";
import {
  ASKED,
  FORT,
  inr,
  LAKE,
  leadMe,
  ROOMS,
  roomsApi,
  roomsFixture,
  SIGNED,
  teamMe,
} from "./wedding-rooms.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingRooms wedding={weddingFixture()} />;
const rowOf = ({ id }: { readonly id: string }) => within(screen.getByTestId(`rooms-${id}`));
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const choose = async (testID: string, name: string) => {
  await press(testID);
  await fireEvent.press(await screen.findByRole("radio", { name }));
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the rooms held for a wedding (TW-55, D-382)", () => {
  it("lead to who sleeps where, for whoever may read it", async () => {
    const view = await renderWithApi(page, roomsApi(teamMe("HT")).fetch);
    await press("rooms-board");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests/rooms",
      params: { wedding: weddingFixture().id },
    });
    await view.unmount();
    await renderWithApi(page, roomsApi(teamMe("FA")).fetch);
    // Its title stands there before the rooms do, and is drawn again with them.
    expect(await screen.findByTestId("wedding-rooms")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Rooms held" })).toBeOnTheScreen();
    expect(screen.queryByTestId("rooms-board")).toBeNull();
  });

  it.each([1440, 390])("stand by hotel, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, roomsApi(leadMe(), { hotels: [LAKE, FORT] }).fetch);
    expect(await screen.findByTestId("wedding-rooms")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Rooms held" })).toBeOnTheScreen();
    expect(
      await screen.findByText(
        /35 rooms on the fullest night, for 70 people\. 12 more asked for\.$/,
      ),
    ).toBeOnTheScreen();
    for (const text of [
      "Heritage room",
      "Contract signed",
      "12 January",
      "35 rooms, 5 given back",
      "11 to 15 February 2027, 4 nights",
      "The ground floor is kept for grandparents.",
    ]) {
      expect(rowOf(SIGNED).getByText(text)).toBeOnTheScreen();
    }
    expect(rowOf(ASKED).getByText("Asked for")).toBeOnTheScreen();
    const fort = within(screen.getByTestId(`rooms-at-${FORT.id}`));
    expect(fort.getByText("No rooms held here.")).toBeOnTheScreen();
  });

  it("show what AMPM pays to those who may read it alone", async () => {
    const view = await renderWithApi(page, roomsApi(leadMe()).fetch);
    expect(await screen.findByText("₹9,500 a room a night")).toBeOnTheScreen();
    // The Project Manager reads it and does not set it.
    expect(screen.queryByTestId(`rooms-${SIGNED.id}-our-rate`)).toBeNull();
    await view.unmount();

    const api = roomsApi(teamMe("HL"));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Heritage room")).toBeOnTheScreen();
    expect(screen.queryByText("We pay")).toBeNull();
    expect(screen.queryByText(/9,500/)).toBeNull();
    expect(api.sent.map(({ path }) => path)).not.toContain(`${ROOMS}/our-rates`);
    for (const testID of ["rooms-add", `rooms-${SIGNED.id}-change`]) {
      expect(screen.queryByTestId(testID)).toBeNull();
    }
  });

  it("are asked for from the page", async () => {
    const api = roomsApi(leadMe());
    await renderWithApi(page, api.fetch);
    await press("rooms-add");
    await press("rooms-submit");
    expect(await screen.findByText("Choose a kind of room")).toBeOnTheScreen();
    await choose("rooms-kind", "Lake-view suite");
    expect(screen.getByText("24 at the hotel, sleeps 3 each")).toBeOnTheScreen();
    await type("rooms-count", "20");
    await type("rooms-family-rate", "12500");
    await press("rooms-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      path: ROOMS,
      body: {
        categoryId: LAKE.kinds[0]?.id,
        checkIn: "2027-02-12",
        checkOut: "2027-02-15",
        rooms: 20,
        status: "requested",
        releaseBy: null,
        familyRate: inr(12_500),
        notes: null,
      },
    });
    await waitFor(() => expect(screen.queryByTestId("rooms-sheet")).toBeNull());
  });

  it("change by what was changed alone", async () => {
    const api = roomsApi(leadMe());
    await renderWithApi(page, api.fetch);
    await press(`rooms-${ASKED.id}-change`);
    // Nothing went back, so nobody is asked how many did.
    expect(screen.queryByTestId("rooms-given-back")).toBeNull();
    await choose("rooms-status", "The hotel holds them");
    await press("rooms-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PATCH",
      path: `${ROOMS}/${ASKED.id}`,
      body: { status: "held" },
    });
  });

  it("go back a few at a time, never more than there are", async () => {
    const api = roomsApi(leadMe());
    await renderWithApi(page, api.fetch);
    await press(`rooms-${SIGNED.id}-give-back`);
    expect(await screen.findByText("35 rooms still held")).toBeOnTheScreen();
    await type("rooms-give-back-count", "36");
    await press("rooms-give-back-submit");
    expect(await screen.findByText("Enter how many, from 1 to 35")).toBeOnTheScreen();
    expect(written(api)).toHaveLength(0);
    await type("rooms-give-back-count", "10");
    await press("rooms-give-back-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toEqual({ roomsGivenBack: 15 });
    expect(await screen.findByText("10 rooms given back")).toBeOnTheScreen();
  });

  it("have AMPM's rate written by the Hotel team, apart from the rest", async () => {
    const api = roomsApi(teamMe("HT"), { ourRate: null });
    await renderWithApi(page, api.fetch);
    await fireEvent.press(
      await screen.findByRole("button", { name: "Add AMPM’s rate for Heritage room" }),
    );
    await type("rooms-our-rate", "9200");
    await press("rooms-our-rate-submit");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PUT",
      path: `${ROOMS}/${SIGNED.id}/our-rate`,
      body: { ourRate: inr(9_200) },
    });
  });

  it("offer nothing to give back once all of them are", async () => {
    const back = roomsFixture({ roomsGivenBack: 40, release: null });
    await renderWithApi(page, roomsApi(leadMe(), { blocks: [back] }).fetch);
    expect(await screen.findByText("All 40 given back")).toBeOnTheScreen();
    expect(screen.queryByTestId(`rooms-${back.id}-give-back`)).toBeNull();
    expect(screen.getByTestId(`rooms-${back.id}-change`)).toBeOnTheScreen();
  });

  it("begin with a hotel, then its kinds of room, then the first ones", async () => {
    const bare = await renderWithApi(page, roomsApi(leadMe(), { hotels: [], blocks: [] }).fetch);
    expect(await screen.findByRole("link", { name: "Open hotels" })).toBeOnTheScreen();
    await bare.unmount();

    const none = { hotels: [{ ...LAKE, kinds: [] }], blocks: [] };
    const without = await renderWithApi(page, roomsApi(leadMe(), none).fetch);
    expect(await screen.findByText(/We don’t know which kinds of room/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Hold rooms" })).toBeNull();
    await without.unmount();

    await renderWithApi(page, roomsApi(leadMe(), { blocks: [] }).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Hold rooms" }));
    expect(await screen.findByTestId("rooms-sheet")).toBeOnTheScreen();
  });

  it("say so when the server refuses, and keep the sheet", async () => {
    const said = "Rose Fort is no longer on this wedding";
    const routes = { [`${ROOMS}/${ASKED.id}`]: () => failure("conflict", 409, said) };
    await renderWithApi(page, roomsApi(leadMe(), { routes }).fetch);
    await press(`rooms-${ASKED.id}-change`);
    await type("rooms-count", "14");
    await press("rooms-submit");
    expect(await screen.findByText(said)).toBeOnTheScreen();
    expect(screen.getByTestId("rooms-sheet")).toBeOnTheScreen();
  });

  it("are nobody's while the guests are switched off, nor for a role without them", async () => {
    const off = weddingsMe(["SA"], { features: ["weddings"] });
    const view = await renderWithApi(page, roomsApi(off).fetch);
    expect(await screen.findByText("Rooms aren’t part of your role")).toBeOnTheScreen();
    await view.unmount();
    await renderWithApi(page, roomsApi(teamMe("CD")).fetch);
    expect(await screen.findByText("Rooms aren’t part of your role")).toBeOnTheScreen();
  });
});
