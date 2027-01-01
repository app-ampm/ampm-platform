import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { enquiryFixture } from "../consultancy-admin/consultancy-admin.test-utils";
import { LATE } from "../wedding-late/late.test-utils";
import { WeddingScreen } from "./wedding-screen";
import {
  CLIENT_ID,
  failure,
  ok,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  weddingsMe,
} from "./weddings.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const WEDDING = `/projects-admin/weddings/${WEDDING_ID}`;
const page = <WeddingScreen projectId={WEDDING_ID} />;
const answering = (wedding: ReturnType<typeof weddingFixture>) => ({
  [WEDDING]: () => ok(wedding),
});

/** The whole page is there once its enquiries have answered, after the wedding itself. */
const settled = () => screen.findByText("None for this wedding.");

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("WeddingScreen", () => {
  it.each([1440, 390])(
    "says whose it is, when, where and how far off, at %i wide",
    async (width) => {
      mockWindow.width = width;
      await renderWithApi(page, weddingsApi(weddingsMe(["SA"])).fetch);
      expect(await screen.findByRole("header", { name: "Ananya & Kabir" })).toBeOnTheScreen();
      expect(
        screen.getByText("Raj Niwas Palace, Jaipur. 12 to 14 February 2027. Run by Priya Manager."),
      ).toBeOnTheScreen();
      expect(screen.getByLabelText("98 days to go")).toBeOnTheScreen();
      expect(within(screen.getByTestId("wedding-status")).getByText("Planning")).toBeOnTheScreen();
      const facts = screen.getByTestId("wedding-facts");
      expect(within(facts).getByText("350")).toBeOnTheScreen();
      expect(within(facts).getByText("An estimate")).toBeOnTheScreen();
      expect(within(facts).getByText("AMPM-2026-001")).toBeOnTheScreen();
      expect(await settled()).toBeOnTheScreen();
    },
  );

  it("opens the form to change it, and the client's page", async () => {
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"])).fetch);
    await settled();
    await fireEvent.press(await screen.findByTestId("wedding-edit"));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/weddings/[projectId]/edit",
      params: { projectId: WEDDING_ID },
    });
    await fireEvent.press(screen.getByTestId("wedding-client-link"));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/leads/accounts/[accountId]",
      params: { accountId: CLIENT_ID },
    });
  });

  it("leads to its guests once the guest list is on, for whoever reads them (D-357)", async () => {
    const features = ["weddings", "guests"];
    await renderWithApi(page, weddingsApi(weddingsMe(["RG"], { features })).fetch);
    await fireEvent.press(await screen.findByTestId("wedding-guests-link"));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/guests",
      params: { wedding: WEDDING_ID },
    });
    await screen.unmount();
    await renderWithApi(page, weddingsApi(weddingsMe(["RG"])).fetch);
    await screen.findByTestId("wedding-facts");
    expect(screen.queryByTestId("wedding-guests-link")).toBeNull();
  });

  it("says what is still to settle while it is being set up", async () => {
    const wedding = weddingFixture({ status: "setup", datesTentative: true, primaryHotel: null });
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), answering(wedding)).fetch);
    const band = await screen.findByTestId("wedding-to-settle");
    expect(within(band).getByText("Two things are still to settle")).toBeOnTheScreen();
    expect(within(band).getByText("The dates and the hotel.")).toBeOnTheScreen();
    expect(await within(band).findByText("Start with the dates")).toBeOnTheScreen();
    await settled();
  });

  it("says what is late on it, over its days (D-340)", async () => {
    const api = weddingsApi(weddingsMe(["SA"]), { [`${WEDDING}/late`]: () => ok(LATE) });
    await renderWithApi(page, api.fetch);
    const late = within(await screen.findByTestId("wedding-late"));
    expect(late.getByText("Four tasks are late")).toBeOnTheScreen();
    await settled();
  });

  it("asks for this wedding's hotel enquiries alone, each opening its page", async () => {
    const enquiry = enquiryFixture();
    const api = weddingsApi(weddingsMe(["SA"]), {
      "/consultancy-admin/enquiries": () => ok({ items: [enquiry], nextCursor: null }),
    });
    await renderWithApi(page, api.fetch);
    const panel = await screen.findByTestId("wedding-enquiries");
    await fireEvent.press(await within(panel).findByText(enquiry.hotelName ?? ""));
    expect(mockPush).toHaveBeenCalledWith(`/enquiries/${enquiry.id}`);
    const asked = api.sent.find(({ path }) => path === "/consultancy-admin/enquiries");
    expect(asked?.query.get("projectId")).toBe(WEDDING_ID);
  });

  it("asks for no enquiries for a role that reads none, and shows no notes it was not sent", async () => {
    const { internalNotes: _hidden, ...wedding } = weddingFixture();
    const api = weddingsApi(weddingsMe(["CD"]), { [WEDDING]: () => ok(wedding) });
    await renderWithApi(page, api.fetch);
    await screen.findByTestId("wedding-facts");
    expect(screen.queryByTestId("wedding-enquiries")).toBeNull();
    expect(screen.queryByTestId("wedding-notes")).toBeNull();
    expect(screen.queryByTestId("wedding-edit")).toBeNull();
    expect(screen.queryByTestId("wedding-client-link")).toBeNull();
    expect(api.sent.some(({ path }) => path === "/consultancy-admin/enquiries")).toBe(false);
  });

  it("lets a Project Manager change the one they run", async () => {
    await renderWithApi(page, weddingsApi(priyasMe()).fetch);
    await settled();
    expect(await screen.findByTestId("wedding-edit")).toBeOnTheScreen();
  });

  it.each([
    ["a Project Manager who does not run it", priyasMe()],
    ["Sales, who only read it", weddingsMe(["SM"])],
  ])("keeps the form from %s", async (_who, me) => {
    const projectLead = { id: "018f0000-0000-7000-8000-0000000e0099", name: "Dev Other" };
    const wedding = answering(weddingFixture({ projectLead }));
    await renderWithApi(page, weddingsApi(me, wedding).fetch);
    await settled();
    expect(screen.getByText("Dev Other")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-edit")).toBeNull();
  });

  it("leaves a finished wedding as it was", async () => {
    const wedding = answering(weddingFixture({ status: "closed" }));
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), wedding).fetch);
    await settled();
    expect(screen.getByText("Finished")).toBeOnTheScreen();
    expect(await screen.findByTestId("wedding-client-link")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-edit")).toBeNull();
  });

  it("reads the same for one that is not there and one that is not theirs", async () => {
    const { fetch } = weddingsApi(priyasMe(), { [WEDDING]: () => failure("not_found", 404) });
    await renderWithApi(page, fetch);
    expect(await screen.findByText("This wedding isn’t here")).toBeOnTheScreen();
  });

  it("offers another go when it could not be read", async () => {
    const { fetch } = weddingsApi(weddingsMe(["SA"]), {
      [WEDDING]: () => failure("internal", 500),
    });
    await renderWithApi(page, fetch);
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });
});
