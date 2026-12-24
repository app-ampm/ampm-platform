import { failure } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { renderWithApi, TODAY, weddingsMe } from "../weddings/weddings.test-utils";
import { WeddingsListScreen } from "../weddings/weddings-list-screen";
import { TeamRequestsScreen } from "./team-requests-screen";
import {
  ANSWERED,
  COUNTS,
  PARKING,
  queueApi,
  REQUESTS,
  SONGS,
} from "./wedding-requests.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    back: jest.fn(),
    replace: jest.fn(),
    setParams: jest.fn(),
    canGoBack: () => false,
  }),
  useLocalSearchParams: () => ({}),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const EVERY = [PARKING, SONGS, ANSWERED];

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the requests of every wedding (TW-42, D-321)", () => {
  it.each([1440, 820, 390])("says whose each one is at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(<TeamRequestsScreen />, queueApi(EVERY).fetch);
    expect(
      await screen.findByText(/^Ananya & Kabir\. Kabir, yesterday, Sangeet$/),
    ).toBeOnTheScreen();
    expect(screen.getByText("One is new, one is being checked")).toBeOnTheScreen();
  });

  it("looks for one by its words, and says when none match", async () => {
    const api = queueApi(EVERY);
    await renderWithApi(<TeamRequestsScreen />, api.fetch);
    await screen.findByTestId("requests-table");
    await fireEvent.changeText(screen.getByLabelText("Search requests"), "songs");
    await waitFor(() => expect(screen.queryByText(PARKING.title)).toBeNull());
    expect(
      api.sent
        .filter(({ path }) => path === REQUESTS)
        .at(-1)
        ?.query.get("search"),
    ).toBe("songs");
    await fireEvent.changeText(screen.getByLabelText("Search requests"), "elephants");
    expect(await screen.findByText("No requests match")).toBeOnTheScreen();
  });

  it("is not there while weddings are off, nor for a role without them", async () => {
    const off = weddingsMe(["SA"], { features: [] });
    await renderWithApi(<TeamRequestsScreen />, queueApi(EVERY, { me: off }).fetch);
    expect(await screen.findByTestId("requests-off")).toBeOnTheScreen();
  });

  it("offers to sign in when nobody is", async () => {
    await renderWithApi(<TeamRequestsScreen />, () =>
      Promise.resolve(failure("unauthenticated", 401)),
    );
    expect(await screen.findByText("Sign in to see the requests")).toBeOnTheScreen();
  });
});

describe("the way there on a phone, which has no menu of pages", () => {
  it("says how many wait for the reader, and opens them", async () => {
    mockWindow.width = 390;
    await renderWithApi(<WeddingsListScreen />, queueApi(EVERY, { counts: COUNTS }).fetch);
    const door = await screen.findByTestId("weddings-requests");
    await waitFor(() => expect(door).toHaveTextContent(/Two wait for you/));
    await fireEvent.press(door);
    expect(mockPush).toHaveBeenCalledWith("/weddings/requests");
  });

  it("is not on a desk, whose menu has it", async () => {
    await renderWithApi(<WeddingsListScreen />, queueApi(EVERY).fetch);
    await screen.findByText("Ananya & Kabir");
    expect(screen.queryByTestId("weddings-requests")).toBeNull();
  });
});
