import { Linking } from "react-native";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { GuestLinksScreen } from "../guest-links/guest-links-screen";
import { onIt, sendingApi } from "../guest-messages/guest-messages.test-utils";
import {
  failure,
  HALDI_ID,
  householdFixture,
  KAPOOR_ID,
  MEERA_ID,
  ok,
  renderWithApi,
  ROHAN_ID,
  SANGEET_ID,
  TODAY,
  WEDDING,
  weddingSummaryFixture,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import {
  CALLS,
  CALL_ROUTES,
  callFixture,
  homeFixture,
  homesPage,
  KAPOOR_CALLS,
  RAO,
  RAO_ID,
} from "./guest-calls.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const RAO_CALLS = `${WEDDING}/households/${RAO_ID}/calls`;

const callsApi = (role: "RG" | "PM" | "SA" = "RG", routes = {}): WeddingsApi =>
  sendingApi(onIt(role), {
    "/projects-admin/weddings": () => ok({ items: [weddingSummaryFixture()], nextCursor: null }),
    ...CALL_ROUTES,
    [`${WEDDING}/households/${RAO_ID}`]: () => ok(householdFixture({ id: RAO_ID, name: "Rao" })),
    ...routes,
  });
const open = async (api: WeddingsApi) => {
  await renderWithApi(<GuestLinksScreen />, api.fetch);
  return api;
};
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const wrote = ({ sent }: WeddingsApi) =>
  sent.filter(({ method }) => method === "POST").map(({ path, body }) => [path, body]);

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
});

describe("the homes to call (TW-53, D-375)", () => {
  it("shows who and why, the first of them open beside the list, and how the homes answer", async () => {
    await open(callsApi());
    expect(await screen.findByText("2 homes to call")).toBeOnTheScreen();
    expect(screen.getByTestId(`call-${KAPOOR_ID}`)).toHaveTextContent(
      /Kapoor3 people, groom’s side. No answer since 3 NovemberNextNot called/,
    );
    expect(screen.getByTestId(`call-${RAO_ID}`)).toHaveTextContent(/Called twice/);
    const beside = within(await screen.findByTestId("call-beside"));
    expect(await beside.findByText(/Ask for Rohan Kapoor, in Hindi/)).toBeOnTheScreen();
    expect(await screen.findByTestId("call-figures-opened")).toHaveTextContent(/^296.*of 342$/);
  });

  it("rings them, and has no button for a home with no number", async () => {
    const ring = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await open(callsApi());
    await press(`ring-${KAPOOR_ID}`);
    expect(ring).toHaveBeenCalledWith("tel:+911234567081");
    expect(screen.queryByTestId(`ring-${RAO_ID}`)).toBeNull();
    ring.mockRestore();
  });

  it("writes down that they come but for one function, and goes on to the next home", async () => {
    const api = await open(callsApi());
    expect(await screen.findByTestId("call-save")).toBeDisabled();
    await fireEvent.press(screen.getByRole("radio", { name: /^Yes, both, to everything/ }));
    await press(`call-to-${SANGEET_ID}`);
    await fireEvent.changeText(screen.getByTestId("call-note"), "Lands on Friday");
    await press("call-save");
    expect(await screen.findByText("What they said is written down")).toBeOnTheScreen();
    const answers = [
      { guestId: ROHAN_ID, functionId: HALDI_ID, status: "attending" },
      { guestId: ROHAN_ID, functionId: SANGEET_ID, status: "not_attending" },
      { guestId: MEERA_ID, functionId: HALDI_ID, status: "attending" },
    ];
    expect(wrote(api)).toEqual([
      [KAPOOR_CALLS, { outcome: "answered", answers, note: "Lands on Friday" }],
    ]);
    const beside = within(await screen.findByTestId("call-beside"));
    expect(await beside.findByText("Rao")).toBeOnTheScreen();
    expect(await beside.findByText("Calls so far")).toBeOnTheScreen();
  });

  it("writes down each person's own answer when some of them come", async () => {
    const api = await open(callsApi());
    await screen.findByTestId("call-save");
    await fireEvent.press(screen.getByRole("radio", { name: /^Some of them/ }));
    await press(`answer-${MEERA_ID}-${HALDI_ID}-tentative`);
    await press("call-save");
    const answers = [{ guestId: MEERA_ID, functionId: HALDI_ID, status: "tentative" }];
    await waitFor(() =>
      expect(wrote(api)).toEqual([[KAPOOR_CALLS, { outcome: "answered", answers, note: null }]]),
    );
  });

  it("puts a home back on the list for the day they named, tomorrow unless told otherwise", async () => {
    const kept = {
      [KAPOOR_CALLS]: () => ok(callFixture({ outcome: "call_back", callAgainOn: "2026-11-12" })),
    };
    const api = await open(callsApi("RG", kept));
    await press("call-later");
    expect(screen.queryByTestId("call-save")).toBeNull();
    await fireEvent.changeText(screen.getByTestId("call-again-on"), "1 November 2026");
    expect(screen.getByTestId("call-later-save")).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId("call-again-on"), "12 November 2026");
    await press("call-later-save");
    expect(await screen.findByText("They’re on the list again on 12 November")).toBeOnTheScreen();
    expect(wrote(api)).toEqual([
      [KAPOOR_CALLS, { outcome: "call_back", callAgainOn: "2026-11-12", note: null }],
    ]);
  });

  it.each([
    ["call-no-answer", "no_answer"],
    ["call-wrong", "wrong_number"],
  ])("takes %s in one press", async (testID, outcome) => {
    const api = await open(callsApi());
    await press(testID);
    await waitFor(() => expect(wrote(api)).toEqual([[KAPOOR_CALLS, { outcome, note: null }]]));
  });

  it("has the call over the list on a phone, and changes home there", async () => {
    mockWindow.width = 390;
    const api = await open(callsApi());
    const card = within(await screen.findByTestId("call-beside"));
    expect(card.getByText("Kapoor")).toBeOnTheScreen();
    await press(`call-${RAO_ID}`);
    expect(card.getByText("Rao")).toBeOnTheScreen();
    await press("call-no-answer");
    await waitFor(() => expect(wrote(api).map(([path]) => path)).toEqual([RAO_CALLS]));
  });

  it("keeps what is typed when the window changes size", async () => {
    await open(callsApi());
    await fireEvent.changeText(await screen.findByTestId("call-note"), "Rang twice");
    mockWindow.width = 768;
    // Anything that draws the page again: the way between the lists.
    await press("calls-show-now");
    expect(screen.getByTestId("call-note")).toHaveProp("value", "Rang twice");
  });

  it("has the reader's own and those for later under their own names", async () => {
    const api = callsApi("RG", { [CALLS]: () => homesPage([], { later: 2 }) });
    await open(api);
    expect(await screen.findByText(/hasn’t answered its reminders/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: /Later/ }));
    await waitFor(() =>
      expect(
        api.sent.filter(({ path }) => path === CALLS).map(({ query }) => query.get("show")),
      ).toEqual(["now", "later"]),
    );
  });

  it("lets a refusal keep what was written", async () => {
    const refused = {
      [KAPOOR_CALLS]: (init?: RequestInit) =>
        init?.method === "POST"
          ? failure("conflict", 409, "This wedding is on hold")
          : ok({ items: [] }),
    };
    await open(callsApi("RG", refused));
    await fireEvent.changeText(await screen.findByTestId("call-note"), "Rang twice");
    await press("call-no-answer");
    expect(await screen.findByText("This wedding is on hold")).toBeOnTheScreen();
    expect(screen.getByTestId("call-note")).toHaveProp("value", "Rang twice");
  });

  it("has nothing to answer for a home that said everything, but what it told us", async () => {
    const settled = householdFixture({
      guests: householdFixture().guests.map((guest) => ({ ...guest, invitedTo: [] })),
    });
    const routes = {
      [CALLS]: () => homesPage([homeFixture(), RAO]),
      [`${WEDDING}/households/${KAPOOR_ID}`]: () => ok(settled),
    };
    await open(callsApi("RG", routes));
    expect(await screen.findByText(/Nothing is open/)).toBeOnTheScreen();
  });
});
