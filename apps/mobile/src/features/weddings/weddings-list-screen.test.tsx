import { setToday } from "../../test/clock";
import { pendingFetch } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { WeddingsListScreen } from "./weddings-list-screen";
import {
  failure,
  ok,
  OTHER_WEDDING_ID,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
  weddingSummaryFixture,
  type WeddingsApi,
} from "./weddings.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

// The window's width decides between the table and a phone's cards.
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const LIST = "/projects-admin/weddings";
const NONE = { comingUp: 0, mine: 0, closing: 0, finished: 0 };
const emptyList = { [LIST]: () => ok({ items: [], nextCursor: null }) };

/** What the list last asked for. */
const lastAsked = ({ sent }: WeddingsApi): string =>
  sent
    .filter(({ path }) => path === LIST)
    .at(-1)
    ?.query.toString() ?? "";

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("WeddingsListScreen", () => {
  it("lists the weddings in a table, each opening its page", async () => {
    await renderWithApi(<WeddingsListScreen />, weddingsApi(weddingsMe(["SA"])).fetch);
    const table = await screen.findByTestId("weddings-table");
    expect(within(table).getByText("Ananya & Kabir")).toBeOnTheScreen();
    expect(within(table).getByText("12 to 14 February, Jaipur")).toBeOnTheScreen();
    expect(within(table).getByText("In 98 days")).toBeOnTheScreen();
    expect(within(table).getByText("Planning")).toBeOnTheScreen();
    expect(within(table).getByText("Priya Manager")).toBeOnTheScreen();
    expect(await screen.findByRole("header", { name: "1 wedding" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(/^Ananya & Kabir, 12 to 14 February/));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]",
      params: { projectId: WEDDING_ID },
    });
  });

  it("is a card each on a phone, with the one happening now marked", async () => {
    mockWindow.width = 390;
    const { fetch } = weddingsApi(weddingsMe(["SA"]), {
      [LIST]: () =>
        ok({
          items: [
            weddingSummaryFixture({ dateFrom: "2026-11-05", dateTo: "2026-11-07" }),
            weddingSummaryFixture({ id: OTHER_WEDDING_ID, name: "Tara", datesTentative: true }),
          ],
          nextCursor: null,
        }),
    });
    await renderWithApi(<WeddingsListScreen />, fetch);
    const first = await screen.findByTestId(`wedding-card-${WEDDING_ID}`);
    expect(within(first).getByText("Now")).toBeOnTheScreen();
    const second = screen.getByTestId(`wedding-card-${OTHER_WEDDING_ID}`);
    expect(within(second).getByText("Dates not fixed")).toBeOnTheScreen();
    expect(screen.queryByTestId("weddings-table")).toBeNull();
  });

  it("asks the server for each view and for what is searched", async () => {
    const me = weddingsMe(["SA"]);
    const api = weddingsApi(me);
    await renderWithApi(<WeddingsListScreen />, api.fetch);
    await screen.findByTestId("weddings-table");
    expect(lastAsked(api)).toBe("view=coming_up&limit=50");
    await fireEvent.press(await screen.findByTestId("weddings-view-mine"));
    await waitFor(() => expect(lastAsked(api)).toContain(`leadUserId=${me.principal.userId}`));
    await fireEvent.press(screen.getByTestId("weddings-view-finished"));
    await waitFor(() => expect(lastAsked(api)).toBe("view=finished&limit=50"));
    await fireEvent.changeText(screen.getByTestId("weddings-search"), "jaipur");
    await waitFor(() => expect(lastAsked(api)).toBe("view=finished&search=jaipur&limit=50"));
  });

  it("shows a Project Manager their own weddings, with no Mine among the views", async () => {
    await renderWithApi(<WeddingsListScreen />, weddingsApi(priyasMe()).fetch);
    expect(await screen.findByRole("header", { name: "My weddings" })).toBeOnTheScreen();
    await screen.findByTestId("weddings-table");
    expect(screen.queryByTestId("weddings-view-mine")).toBeNull();
    expect(screen.getByTestId("weddings-new")).toBeOnTheScreen();
  });

  it("offers a new wedding only to a role that makes them", async () => {
    await renderWithApi(<WeddingsListScreen />, weddingsApi(weddingsMe(["CD"])).fetch);
    await screen.findByTestId("weddings-table");
    expect(screen.queryByTestId("weddings-new")).toBeNull();
  });
});

describe("WeddingsListScreen, with nothing to list", () => {
  it("shows that it is loading", async () => {
    await renderWithApi(<WeddingsListScreen />, pendingFetch);
    expect(screen.getByTestId("weddings-loading")).toBeOnTheScreen();
    // Whose weddings they are is not known yet, so the title does not say.
    expect(screen.getByRole("header", { name: "Weddings" })).toBeOnTheScreen();
  });

  it("offers another go when the list could not be read", async () => {
    const { fetch } = weddingsApi(weddingsMe(["SA"]), { [LIST]: () => failure("internal", 500) });
    await renderWithApi(<WeddingsListScreen />, fetch);
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });

  it("leads to the first wedding while there is none", async () => {
    const { fetch } = weddingsApi(weddingsMe(["SA"]), {
      ...emptyList,
      [`${LIST}/counts`]: () => ok(NONE),
    });
    await renderWithApi(<WeddingsListScreen />, fetch);
    const empty = await screen.findByTestId("weddings-none-yet");
    await fireEvent.press(within(empty).getByRole("link", { name: "New wedding" }));
    expect(mockPush).toHaveBeenCalledWith("/weddings/new");
  });

  it("says a view is empty, and that a search found nothing", async () => {
    await renderWithApi(<WeddingsListScreen />, weddingsApi(weddingsMe(["SA"]), emptyList).fetch);
    await fireEvent.press(await screen.findByTestId("weddings-view-closing"));
    expect(await screen.findByText("Nothing is closing")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("weddings-search"), "nobody");
    expect(await screen.findByText("No weddings match")).toBeOnTheScreen();
  });

  it("says plainly that weddings are switched off, at an address someone kept", async () => {
    const { fetch } = weddingsApi(weddingsMe(["SA"], { features: [] }), {
      [LIST]: () => failure("not_found", 404),
      [`${LIST}/counts`]: () => failure("not_found", 404),
    });
    await renderWithApi(<WeddingsListScreen />, fetch);
    expect(await screen.findByText("Weddings aren’t open yet")).toBeOnTheScreen();
    expect(screen.queryByTestId("weddings-search")).toBeNull();
    expect(screen.queryByTestId("weddings-new")).toBeNull();
  });
});
