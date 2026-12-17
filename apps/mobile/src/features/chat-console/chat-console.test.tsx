import type {
  ChatConsoleView,
  ConversationContextView,
  MeResponse,
  StaffRoleCode,
} from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { failure, ok, renderWithApi, TEST_API_BASE } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { chatMessage, conversation, CONVERSATION_ID } from "../chat/chat.fixtures";
import { ChatConsoleScreen } from "./chat-console-screen";
import { ChatConversationScreen } from "./chat-conversation-screen";

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  setParams: jest.fn(),
  dismissTo: jest.fn(),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));
jest.mock("socket.io-client", () => ({
  io: () => ({
    connected: false,
    active: false,
    on: jest.fn(),
    off: jest.fn(),
    emit: jest.fn(),
    connect: jest.fn(),
    disconnect: jest.fn(),
  }),
}));
// The window's width picks the composition: the conversation alone below 1024, three columns above.
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const ME_ID = "018f0000-0000-7000-8000-00000000f00d";
const OTHER_ID = "018f0000-0000-7000-8000-0000000000c9";
const BASE = "/chat/conversations";
const THREAD = `${BASE}/${CONVERSATION_ID}`;

function staff(roles: StaffRoleCode[]): MeResponse {
  return {
    principal: {
      type: "staff",
      userId: ME_ID,
      name: "Ritu Kapoor",
      email: null,
      phone: null,
      status: "active",
      lastLoginAt: null,
    },
    roles,
    customRoles: [],
    customCapabilities: [],
    memberships: [],
    entitlements: {
      modules: [],
      readOnlyModules: [],
      hotelReach: [],
      financeReach: [],
      requestTypes: { wedding: [], account: [] },
    },
    isDemo: false,
  };
}

const SETTINGS: ChatConsoleView = {
  cannedReplies: [{ title: "Ask for dates", body: "Could you share your dates?" }],
  unassignedAlertMinutes: 15,
};
const CONTEXT: ConversationContextView = {
  account: { id: "018f0000-0000-7000-8000-0000000000a1", name: "Mehra family", status: "active" },
  subscription: { planName: "Hotel Discovery", status: "active", endsAt: null },
  enquiries: [],
  hotel: null,
};
// The client asked 30 minutes ago and nobody holds it: past the 15 configured minutes.
const WAITING = conversation({
  status: "open",
  assignee: null,
  unreadCount: 0,
  lastMessage: {
    senderType: "client",
    body: "Is March free?",
    createdAt: new Date(Date.now() - 30 * 60_000).toISOString(),
  },
  lastMessageAt: new Date(Date.now() - 30 * 60_000).toISOString(),
});
const OTHER = conversation({ id: OTHER_ID, subject: "Rooms", status: "waiting_on_client" });

/** The console's API for a staff member, recording each write as "METHOD path body". */
function consoleApi(me: MeResponse, writes: string[], assignees: "ok" | "refused" = "ok") {
  const routes: Record<string, (body: string) => Response> = {
    "GET /me": () => ok(me),
    "GET /chat/console": () => ok(SETTINGS),
    [`GET ${BASE}`]: () => ok({ items: [WAITING, OTHER], nextCursor: null }),
    [`GET ${THREAD}`]: () => ok(WAITING),
    [`GET ${THREAD}/messages`]: () =>
      ok({
        items: [
          chatMessage({ senderType: "client", senderName: "Ananya Mehra", body: "Is March free?" }),
        ],
        nextCursor: null,
      }),
    [`GET ${THREAD}/context`]: () => ok(CONTEXT),
    [`GET ${THREAD}/assignees`]: () =>
      assignees === "ok"
        ? ok({ items: [{ id: ME_ID, name: "Ritu Kapoor" }] })
        : failure("forbidden", 403),
    [`PATCH ${THREAD}/assignment`]: () =>
      ok({ ...WAITING, assignee: { id: ME_ID, name: "Ritu Kapoor" } }),
    [`POST ${THREAD}/messages`]: () => ok(chatMessage({ mine: true })),
  };
  return (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).replace(TEST_API_BASE, "").split("?")[0] ?? "";
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? init.body : "";
    if (method !== "GET") writes.push(`${method} ${path} ${body}`.trim());
    const route = routes[`${method} ${path}`];
    return Promise.resolve(route ? route(body) : failure("not_found", 404));
  };
}

beforeEach(() => {
  Object.values(mockRouter).forEach((fn) => fn.mockReset());
  mockWindow.width = 390;
  setAccessToken("signed-in-token");
});

describe("ChatConsoleScreen (TW-98)", () => {
  it("marks the conversation nobody has answered past the configured minutes, and switches views", async () => {
    await renderWithApi(<ChatConsoleScreen view="active" />, consoleApi(staff(["SM"]), []));
    expect(await screen.findByText("Unanswered 30 min")).toBeOnTheScreen();
    expect(screen.getByText("With the client")).toBeOnTheScreen();
    expect(screen.getAllByText("Mehra family · Unassigned").length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId("console-view-mine"));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ view: "mine" });
    await fireEvent.press(screen.getByTestId(`console-row-${CONVERSATION_ID}`));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/chat/[id]",
      params: { id: CONVERSATION_ID },
    });
  });
});

describe("ChatConversationScreen (TW-98)", () => {
  it("takes the conversation, fills a canned reply and sends it", async () => {
    const writes: string[] = [];
    await renderWithApi(
      <ChatConversationScreen conversationId={CONVERSATION_ID} view="active" />,
      consoleApi(staff(["SM"]), writes),
    );
    expect(await screen.findByText("Is March free?")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId("console-take"));
    await waitFor(() =>
      expect(writes).toContain(`PATCH ${THREAD}/assignment {"assignedUserId":"${ME_ID}"}`),
    );
    await fireEvent.press(screen.getByTestId("console-canned-0"));
    expect(screen.getByTestId("console-composer-field").props.value).toBe(
      "Could you share your dates?",
    );
    await fireEvent.press(screen.getByTestId("console-composer-send"));
    await waitFor(() =>
      expect(writes).toContain(`POST ${THREAD}/messages {"body":"Could you share your dates?"}`),
    );
  });

  it("tells a role that may only read that it cannot reply, and offers no assign", async () => {
    await renderWithApi(
      <ChatConversationScreen conversationId={CONVERSATION_ID} view="active" />,
      consoleApi(staff(["FA"]), [], "refused"),
    );
    expect(
      await screen.findByText("You can read this conversation but not reply."),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("console-composer")).toBeNull();
    expect(screen.queryByTestId("console-assign")).toBeNull();
  });

  it("sets the queue, the conversation and the client panel side by side from 1024", async () => {
    mockWindow.width = 1440;
    await renderWithApi(
      <ChatConversationScreen conversationId={CONVERSATION_ID} view="active" />,
      consoleApi(staff(["SM"]), []),
    );
    expect(await screen.findByTestId("console-queue-panel")).toBeOnTheScreen();
    expect(await screen.findByText("Hotel Discovery")).toBeOnTheScreen();
    expect(screen.getByTestId("console-composer")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId(`console-row-${OTHER_ID}`));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ id: OTHER_ID });
  });
});
