import type { MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { failure, ok, renderWithApi, type FetchFn, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { act, fireEvent, screen, waitFor } from "../../test/render";
import { conversation } from "../chat/chat.fixtures";
import { ENQUIRY_ID, enquiryFixture } from "../consultancy-admin/consultancy-admin.test-utils";
import { onBothWeddings } from "../tasks/tasks.test-utils";
import {
  COUNTS,
  PARKING,
  queueApi,
  requestFixture,
  SONGS,
  ZOYA,
} from "../wedding-requests/wedding-requests.test-utils";
import { TODAY, weddingsMe } from "../weddings/weddings.test-utils";
import { InboxScreen } from "./inbox-screen";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), push: mockPush, replace: jest.fn() }),
}));
const mockLive = jest.fn();
jest.mock("@ampm/api-client", () => ({
  ...jest.requireActual<object>("@ampm/api-client"),
  useChatInboxLive: () => mockLive(),
}));
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const CHATS = "/chat/conversations";
const ENQUIRIES = "/consultancy-admin/enquiries";
const REQUESTS = "/client-requests-admin/requests";

/** Asked 41 minutes ago, with nobody on it: past the 15 the rules set. */
const LATE_CHAT = conversation({
  accountName: "Sana Qureshi",
  status: "open",
  assignee: null,
  lastMessage: { senderType: "client", body: "Is March too warm?", createdAt: TODAY },
  lastMessageAt: "2026-11-06T05:49:00.000Z",
});
/** Sent three hours ago. */
const ENQUIRY = enquiryFixture({ submittedAt: "2026-11-06T03:30:00.000Z" });
/** One a colleague has taken, which is theirs to answer. */
const ZOYAS = requestFixture({
  id: "018f0000-0000-7000-8000-0000000c0009",
  status: "under_review",
  title: "Can we move the mehndi?",
  takenBy: ZOYA,
});

const page = (...items: readonly unknown[]) => ok({ items, nextCursor: null });

/** The inbox for someone, with a late chat, an enquiry and three requests, unless `routes` says otherwise. */
async function open(me: MeResponse, routes: Readonly<Record<string, Route>> = {}, forYou = 2) {
  const api = queueApi([PARKING, SONGS, ZOYAS], {
    me,
    counts: { ...COUNTS, forYou },
    routes: {
      [CHATS]: () => page(LATE_CHAT),
      "/chat/console": () => ok({ cannedReplies: [], unassignedAlertMinutes: 15 }),
      [ENQUIRIES]: () => page(ENQUIRY),
      ...routes,
    },
  });
  const fetch: FetchFn = (input, init) =>
    REQUESTS in routes && new URL(String(input)).pathname === REQUESTS
      ? Promise.resolve(routes[REQUESTS](init))
      : api.fetch(input, init);
  await renderWithApi(<InboxScreen />, fetch);
  return { asked: () => api.sent.map(({ path }) => path) };
}

const MANAGER = onBothWeddings();
const rows = () => screen.getAllByTestId(/^inbox-(chat|enquiry|request)-/);
const spoken = () => rows().map((row) => String(row.props.accessibilityLabel).split(". ")[0]);

beforeEach(() => {
  setToday(TODAY);
  setAccessToken("signed-in-token");
  mockWindow.width = 390;
  mockPush.mockReset();
  mockLive.mockReset();
});

describe("the Inbox's list of everyone who waits", () => {
  it("has the chats, the enquiries and the requests, the longest wait first", async () => {
    await open(MANAGER);
    expect(await screen.findByText("Four waiting")).toBeOnTheScreen();
    // Asked the day before, in the morning and 41 minutes ago; the requests are the reader's to answer.
    expect(spoken()).toEqual(["Ananya & Kabir", "Ananya & Kabir", "Ananya Sharma", "Sana Qureshi"]);
    expect(screen.getByText("Two more songs for the cousins")).toBeOnTheScreen();
  });

  it("leaves out what a colleague has taken, as the menu's count does", async () => {
    await open(MANAGER);
    await screen.findByText("Four waiting");
    expect(screen.queryByText("Can we move the mehndi?")).toBeNull();
  });

  it("says that a chat is late, and never an enquiry or a request", async () => {
    await open(MANAGER);
    expect(await screen.findByText("One chat is late")).toBeOnTheScreen();
    expect(screen.getAllByText("Late")).toHaveLength(1);
    expect(screen.getByText("41 min")).toBeOnTheScreen();
  });

  it.each([
    [
      "chat",
      /^inbox-chat-/,
      { pathname: "/chat/[id]", params: { id: LATE_CHAT.id, from: "inbox" } },
    ],
    ["enquiry", /^inbox-enquiry-/, `/enquiries/${ENQUIRY_ID}?stage=waiting&from=inbox`],
    [
      "request",
      `inbox-request-${PARKING.id}`,
      { pathname: "/weddings/requests/[requestId]", params: { requestId: PARKING.id } },
    ],
  ])("opens the page of the %s", async (_kind, testID, href) => {
    await open(MANAGER);
    await fireEvent.press(await screen.findByTestId(testID));
    expect(mockPush).toHaveBeenCalledWith(href);
  });

  it("lets a chat turn late while the page stays open, though nothing new was read", async () => {
    const everyMinute = jest.spyOn(globalThis, "setInterval");
    await open(MANAGER, {
      [CHATS]: () => page({ ...LATE_CHAT, lastMessageAt: "2026-11-06T06:29:00.000Z" }),
    });
    expect(await screen.findByText("1 min")).toBeOnTheScreen();
    expect(screen.queryByText("Late")).toBeNull();
    setToday("2026-11-06T07:09:00.000Z");
    const ticks = everyMinute.mock.calls.filter(([, wait]) => wait === 60_000);
    await act(() => ticks.forEach(([tick]) => (tick as () => void)()));
    expect(screen.getByText("40 min")).toBeOnTheScreen();
    expect(screen.getByText("One chat is late")).toBeOnTheScreen();
    everyMinute.mockRestore();
  });

  it("is a table from 768", async () => {
    mockWindow.width = 1280;
    await open(MANAGER);
    expect(await screen.findByTestId("inbox-table")).toBeOnTheScreen();
    for (const heading of ["From", "Kind", "With", "Waiting"]) {
      expect(screen.getByText(heading)).toBeOnTheScreen();
    }
    expect(screen.getByText("You")).toBeOnTheScreen();
  });
});

describe("the lists a person doesn't have", () => {
  it("are neither shown nor asked for", async () => {
    const { asked } = await open(weddingsMe(["FA"], { features: [] }));
    expect(await screen.findByText("Two waiting")).toBeOnTheScreen();
    expect(asked()).not.toContain(REQUESTS);
  });

  it("leave Sales the clients alone, who reads the families' requests and takes none on", async () => {
    const { asked } = await open(weddingsMe(["SM"]), {}, 0);
    expect(await screen.findByText("Two waiting")).toBeOnTheScreen();
    expect(asked()).not.toContain(REQUESTS);
  });

  it("leave a creative the chats and the requests", async () => {
    const { asked } = await open(onBothWeddings(weddingsMe(["CD"])));
    await screen.findByText("Sana Qureshi");
    expect(asked()).not.toContain(ENQUIRIES);
    expect(asked()).toContain(REQUESTS);
  });

  it("leave someone without a role a word about it", async () => {
    const { asked } = await open(weddingsMe([]));
    expect(await screen.findByText("The inbox isn’t part of your role")).toBeOnTheScreen();
    expect(asked().filter((path) => [CHATS, ENQUIRIES, REQUESTS].includes(path))).toEqual([]);
    expect(mockLive).not.toHaveBeenCalled();
  });
});

describe("when there is nothing to show", () => {
  const NOTHING: Readonly<Record<string, Route>> = {
    [CHATS]: () => page(),
    [ENQUIRIES]: () => page(),
    [REQUESTS]: () => page(),
  };

  it("says that everyone has an answer", async () => {
    await open(MANAGER, NOTHING);
    expect(await screen.findByTestId("inbox-empty")).toBeOnTheScreen();
    expect(screen.getByText("Nobody’s waiting")).toBeOnTheScreen();
  });

  it("never says so while more wait than were read", async () => {
    const more = () =>
      ok({ items: [{ ...ZOYAS, status: "clarification_requested" }], nextCursor: ZOYAS.id });
    await open(MANAGER, { ...NOTHING, [REQUESTS]: more }, 3);
    expect(await screen.findByText(/^More are waiting/)).toBeOnTheScreen();
    expect(screen.queryByTestId("inbox-empty")).toBeNull();
    expect(screen.getByText("Inbox")).toBeOnTheScreen();
  });

  it("shows the rest and what is missing when one list can't be read, and counts nothing", async () => {
    let isDown = true;
    await open(MANAGER, {
      [ENQUIRIES]: () => (isDown ? failure("internal", 500) : page(ENQUIRY)),
    });
    expect(await screen.findByText("The enquiries are missing here")).toBeOnTheScreen();
    expect(screen.getByText("Sana Qureshi")).toBeOnTheScreen();
    expect(screen.getByText("Inbox")).toBeOnTheScreen();
    isDown = false;
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Four waiting")).toBeOnTheScreen();
  });

  it("says so once when none of them can be read", async () => {
    const down = () => failure("internal", 500);
    await open(MANAGER, { [CHATS]: down, [ENQUIRIES]: down, [REQUESTS]: down });
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: "Try again" })).toHaveLength(1),
    );
    expect(screen.queryByText(/missing here/)).toBeNull();
    expect(screen.queryByTestId("inbox-empty")).toBeNull();
  });
});
