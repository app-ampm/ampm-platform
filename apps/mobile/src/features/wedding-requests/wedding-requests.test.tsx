import { failure, heldBack, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { WeddingScreen } from "../weddings/wedding-screen";
import {
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";
import {
  ANSWERED,
  KABIR,
  PARKING,
  PARKING_TAKEN,
  pathOf,
  queueApi,
  readOnly,
  REQUESTS,
  SONGS,
} from "./wedding-requests.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const EVERY = [PARKING, SONGS, ANSWERED];
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const sentTo = (api: WeddingsApi) =>
  written(api).map(({ method, path, body }) => [method, path, body]);

async function open(api = queueApi(EVERY)) {
  await renderWithApi(<WeddingScreen projectId={WEDDING_ID} section="requests" />, api.fetch);
  return api;
}

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the Requests tab (TW-42, D-321)", () => {
  it("shows the first one beside the list at a desk, and another once it is pressed", async () => {
    await open();
    const beside = within(await screen.findByTestId("request-beside"));
    expect(beside.getByRole("header", { name: PARKING.title })).toBeOnTheScreen();
    // The page is called Requests once: the list has no title of its own.
    expect(screen.getAllByRole("header", { name: "Requests" })).toHaveLength(1);
    expect(beside.getByText(PARKING.description)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(/^Two more songs for the cousins\. Kabir/));
    expect(await screen.findByRole("header", { name: SONGS.title })).toBeOnTheScreen();
    // Its words are its name, so they are not said twice: in its row and over the talk alone.
    expect(screen.getAllByText(SONGS.description)).toHaveLength(2);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it.each([1100, 820, 390])("opens each on its own page at %i wide", async (width) => {
    mockWindow.width = width;
    await open();
    await fireEvent.press(await screen.findByLabelText(/^Two more songs for the cousins\. Kabir/));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/requests/[requestId]",
      params: { requestId: SONGS.id },
    });
    expect(screen.queryByTestId("request-beside")).toBeNull();
  });

  it("takes a new one, and says so though the button is gone by then", async () => {
    const taken: { now: boolean } = { now: false };
    const api = await open(
      queueApi(EVERY, {
        routes: {
          [`${pathOf(PARKING)}/take`]: () => {
            taken.now = true;
            return ok(PARKING_TAKEN);
          },
          [pathOf(PARKING)]: () => ok(taken.now ? PARKING_TAKEN : PARKING),
        },
      }),
    );
    const list = within(await screen.findByTestId("requests-list"));
    // Only the first: the other is with Priya already.
    expect(list.getAllByText("New")).toHaveLength(1);
    expect(list.getByText("You")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByLabelText(`Take it, “${PARKING.title}”`));
    expect(await screen.findByText("It’s yours now")).toBeOnTheScreen();
    expect(await screen.findByTestId("request-answer")).toBeOnTheScreen();
    expect(sentTo(api)).toEqual([["POST", `${pathOf(PARKING)}/take`, undefined]]);
  });

  it.each([1440, 390])(
    "leaves its chips where they are when the list arrives, at %i",
    async (width) => {
      mockWindow.width = width;
      const { fetch, arrive } = heldBack(queueApi(EVERY).fetch, REQUESTS);
      await renderWithApi(<WeddingScreen projectId={WEDDING_ID} section="requests" />, fetch);
      const chip = await screen.findByTestId("requests-view-settled");
      expect(screen.queryByTestId("requests-list")).toBeNull();
      arrive();
      expect(await screen.findByTestId("requests-list")).toBeOnTheScreen();
      expect(chip).toBeOnTheScreen();
    },
  );

  it("asks for the finished ones when they are looked at", async () => {
    const api = await open();
    await press("requests-view-settled");
    expect(await screen.findByRole("header", { name: ANSWERED.title })).toBeOnTheScreen();
    const lists = api.sent.filter(({ path }) => path === REQUESTS);
    expect(lists.at(-1)?.query.get("view")).toBe("settled");
    expect(lists.every(({ query }) => query.get("projectId") === WEDDING_ID)).toBe(true);
  });

  it("says so when there is nothing, each list in its own words", async () => {
    await open(queueApi([]));
    expect(await screen.findByText("Nothing to answer")).toBeOnTheScreen();
    await press("requests-view-with_family");
    expect(await screen.findByText("Nothing waits on a family")).toBeOnTheScreen();
  });

  it("writes one down for the family after a call, then opens it", async () => {
    const down = { ...PARKING, number: 7, isWrittenByAmpm: true };
    const api = queueApi(EVERY);
    await open({
      ...api,
      get sent() {
        return api.sent;
      },
      fetch: (input, init) =>
        init?.method === "POST" && String(input).endsWith(REQUESTS)
          ? api.fetch(input, init).then(() => ok(down))
          : api.fetch(input, init),
    });
    await press("requests-write-down");
    await press("write-down-submit");
    expect(await screen.findByText("Choose who asked")).toBeOnTheScreen();
    expect(screen.getByText("Write what they asked for")).toBeOnTheScreen();
    await press("write-down-who");
    await fireEvent.press(await screen.findByText(KABIR.name));
    await fireEvent.changeText(
      screen.getByTestId("write-down-words"),
      " A room on the ground floor ",
    );
    await fireEvent.press(screen.getByTestId("request-about-hotel"));
    await press("write-down-submit");
    expect(await screen.findByText("It’s request 7, and they know")).toBeOnTheScreen();
    expect(sentTo(api)).toEqual([
      [
        "POST",
        REQUESTS,
        {
          projectId: WEDDING_ID,
          askedByUserId: KABIR.id,
          requestType: "question",
          topic: "hotel",
          functionId: null,
          description: "A room on the ground floor",
        },
      ],
    ]);
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ params: { requestId: down.id } }),
    );
  });

  it("tells whoever writes one down that nobody of the family can sign in", async () => {
    await open(
      queueApi([], {
        routes: { "/client-requests-admin/askers": () => ok({ items: [] }) },
      }),
    );
    await press("requests-write-down");
    expect(await screen.findByText(/Nobody of this family can sign in yet/)).toBeOnTheScreen();
  });

  it("lets Sales read them, and neither take one nor write one down", async () => {
    await open(
      queueApi([readOnly(PARKING)], {
        me: weddingsMe(["SM"]),
      }),
    );
    expect(await screen.findByTestId("requests-list")).toBeOnTheScreen();
    expect(screen.queryByText("Take it")).toBeNull();
    expect(screen.queryByTestId("requests-write-down")).toBeNull();
    expect(screen.queryByTestId("requests-view-yours")).toBeNull();
    // Among the facts beside the list, with nothing to change it by.
    expect(await screen.findByText("Nobody yet")).toBeOnTheScreen();
    expect(screen.queryByTestId("request-give")).toBeNull();
  });

  it("says when they can't be reached", async () => {
    const api = queueApi(EVERY);
    await open({
      sent: api.sent,
      fetch: (input, init) =>
        String(input).includes(`${REQUESTS}?`)
          ? Promise.resolve(failure("internal", 500))
          : api.fetch(input, init),
    });
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
    expect(screen.queryByTestId("requests-list")).toBeNull();
  });
});
