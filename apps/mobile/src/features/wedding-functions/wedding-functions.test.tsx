import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { WeddingScreen } from "../weddings/wedding-screen";
import {
  failure,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { ok } from "../../test/api";
import {
  ALL,
  BALLROOM_ID,
  BRUNCH,
  functionRoutes,
  FUNCTIONS,
  HALDI,
  KINDS,
  ON_IT,
  SANGEET,
} from "./wedding-functions.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingScreen projectId={WEDDING_ID} section="functions" />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) => {
  const field = await screen.findByTestId(testID);
  await fireEvent.changeText(field, text);
  await fireEvent(field, "blur");
};
const choose = async (field: string, name: RegExp) => {
  await press(field);
  await fireEvent.press(await screen.findByRole("radio", { name }));
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the Functions tab (TW-34, D-314)", () => {
  it.each([1440, 390])("shows the functions under their days, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), functionRoutes()).fetch);
    expect(
      await screen.findByText("Three functions over three days, and one cancelled"),
    ).toBeOnTheScreen();
    const saturday = within(screen.getByTestId("function-day-2027-02-13"));
    expect(saturday.getByRole("header", { name: "Saturday 13 February" })).toBeOnTheScreen();
    const sangeet = within(saturday.getByTestId(`function-${SANGEET.id}`));
    expect(sangeet.getByText("19:30 to 01:00")).toBeOnTheScreen();
    expect(sangeet.getByText("Darbar Hall, Raj Niwas Palace")).toBeOnTheScreen();
    expect(sangeet.getByText("Planned")).toBeOnTheScreen();
    expect(sangeet.getByText("236 guests")).toBeOnTheScreen();
    const brunch = within(screen.getByTestId(`function-${BRUNCH.id}`));
    expect(brunch.getByText("Cancelled")).toBeOnTheScreen();
    await press(`function-${SANGEET.id}`);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/functions/[functionId]",
      params: { projectId: WEDDING_ID, functionId: SANGEET.id },
    });
  });

  it("is only to read for the roles that add nothing, and on a finished wedding", async () => {
    await renderWithApi(page, weddingsApi(weddingsMe(["CD"], ON_IT), functionRoutes()).fetch);
    await screen.findByTestId("wedding-functions");
    expect(screen.queryByTestId("function-add")).toBeNull();
    await screen.unmount();
    const closed = {
      ...functionRoutes(),
      [`/projects-admin/weddings/${WEDDING_ID}`]: () => ok(weddingFixture({ status: "closed" })),
    };
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), closed).fetch);
    await screen.findByTestId("wedding-functions");
    expect(screen.queryByTestId("function-add")).toBeNull();
  });

  it("says of a day that isn't one of the wedding's, while its dates are rough", async () => {
    const late = { ...SANGEET, functionDate: "2027-02-20" };
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), functionRoutes([HALDI, late])).fetch);
    const day = within(await screen.findByTestId("function-day-2027-02-20"));
    expect(day.getByText(/^Outside the wedding’s days, /)).toBeOnTheScreen();
    expect(screen.getAllByText(/^Outside the wedding’s days, /)).toHaveLength(1);
  });

  it("says when they did not load, and when there are none", async () => {
    const down = { ...functionRoutes(), [FUNCTIONS]: () => failure("internal_error", 500) };
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), down).fetch);
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
    await screen.unmount();
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), functionRoutes([])).fetch);
    const none = within(await screen.findByTestId("functions-none"));
    await fireEvent.press(none.getByRole("button", { name: "Add a function" }));
    expect(await screen.findByTestId("function-submit")).toBeOnTheScreen();
  });

  it("asks nothing of a reader when there are none", async () => {
    await renderWithApi(page, weddingsApi(weddingsMe(["FA"]), functionRoutes([])).fetch);
    const none = within(await screen.findByTestId("functions-none"));
    expect(none.getByText(/once they are planned/)).toBeOnTheScreen();
    expect(none.queryByRole("button")).toBeNull();
  });
});

describe("adding a function", () => {
  it("asks for what is missing, then sends the whole of it", async () => {
    const api = weddingsApi(priyasMe(), functionRoutes());
    await renderWithApi(page, api.fetch);
    await press("function-add");
    await press("function-submit");
    expect(await screen.findByText("Choose what kind of function it is")).toBeOnTheScreen();
    expect(screen.getByText("Choose its day")).toBeOnTheScreen();
    await choose("function-type", /^Sangeet/);
    expect(await screen.findByTestId("function-name")).toHaveProp("value", "Sangeet");
    await type("function-name", "Sangeet by the lake");
    await type("function-day", "13 February 2027");
    await type("function-starts", "7.30 pm");
    await type("function-ends", "1 am");
    await choose("function-venue", /^Darbar Hall/);
    await type("function-guests", "350");
    expect(
      await screen.findByText("Darbar Hall: holds 300, fewer than the guests expected"),
    ).toBeOnTheScreen();
    await press("function-submit");
    expect(await screen.findByText("Sangeet by the lake is on this wedding")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        method: "POST",
        path: FUNCTIONS,
        body: {
          functionTypeId: KINDS.sangeet.id,
          name: "Sangeet by the lake",
          functionDate: "2027-02-13",
          startTime: "19:30",
          endTime: "01:00",
          venueKind: "hotel_venue",
          hotelVenueId: BALLROOM_ID,
          guestEstimate: 350,
        },
      },
    ]);
  });

  it("shows the server's refusal under its field, and keeps what was typed", async () => {
    const refused = [
      { path: "functionDate", message: "Choose a day of the wedding: 13 February 2027" },
    ];
    const routes = functionRoutes();
    const api = weddingsApi(weddingsMe(["SA"]), {
      ...routes,
      [FUNCTIONS]: (init) =>
        init?.method === "POST"
          ? failure("validation_failed", 422, "Check the fields", refused)
          : ok({ items: ALL }),
    });
    await renderWithApi(page, api.fetch);
    await press("function-add");
    await choose("function-type", /^Haldi/);
    await type("function-day", "12 February 2027");
    await press("function-submit");
    const sheet = within(await screen.findByTestId("function-sheet"));
    expect(
      await sheet.findByText("Choose a day of the wedding: 13 February 2027"),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("function-name")).toHaveProp("value", "Haldi");
    await type("function-day", "13 February 2027");
    expect(sheet.queryByText("Choose a day of the wedding: 13 February 2027")).toBeNull();
  });
});

describe("the functions on a wedding's overview", () => {
  const overview = <WeddingScreen projectId={WEDDING_ID} />;

  it("stand under their days, without the one cancelled", async () => {
    await renderWithApi(overview, weddingsApi(weddingsMe(["SA"]), functionRoutes()).fetch);
    const days = within(await screen.findByTestId("wedding-days"));
    expect(days.getByText("Friday 12 February")).toBeOnTheScreen();
    expect(days.getByTestId(`function-${HALDI.id}`)).toBeOnTheScreen();
    expect(days.queryByTestId(`function-${BRUNCH.id}`)).toBeNull();
  });

  it("are left out until there is one", async () => {
    await renderWithApi(overview, weddingsApi(weddingsMe(["SA"]), functionRoutes([])).fetch);
    expect(await screen.findByText("The wedding")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-days")).toBeNull();
  });
});
