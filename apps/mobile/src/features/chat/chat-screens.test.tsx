import { setAccessToken } from "@/lib/session";

import { ok, renderWithApi, routedFetch, type Route } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { CONVERSATION_ID, ENQUIRY_ID, chatMessage, conversation } from "./chat.fixtures";
import { ChatListScreen } from "./chat-list-screen";
import { ChatThreadScreen } from "./chat-thread-screen";
import { NewConversationScreen } from "./new-conversation-screen";

const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));
// The live socket never connects in a test: every listener and emit is taken and dropped.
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

const BASE = "/chat/conversations";
const THREAD = `${BASE}/${CONVERSATION_ID}`;
const MINE = chatMessage({
  id: "018f0000-0000-7000-8000-0000000000b1",
  senderType: "client",
  senderName: "Ananya Mehra",
  mine: true,
  body: "Is March free?",
  createdAt: new Date(Date.now() - 60_000).toISOString(),
});

/** The thread's API, recording each write as "METHOD path body". */
function threadApi(writes: string[], status: "waiting_on_client" | "closed" = "waiting_on_client") {
  const write =
    (path: string, data: unknown): Route =>
    (init) => {
      writes.push(`${init?.method ?? "GET"} ${path} ${String(init?.body ?? "")}`.trim());
      return ok(data);
    };
  return routedFetch({
    [THREAD]: () =>
      ok(conversation({ status, unreadCount: writes.some((w) => w.includes("/read")) ? 0 : 1 })),
    [`${THREAD}/messages`]: (init) =>
      init?.method === "POST"
        ? write(
            "messages",
            chatMessage({ id: "018f0000-0000-7000-8000-0000000000b3", mine: true }),
          )(init)
        : ok({ items: [chatMessage(), MINE], nextCursor: null }),
    [`${THREAD}/read`]: write("read", { marked: 1 }),
    [`${THREAD}/close`]: write("close", conversation({ status: "closed" })),
  });
}

beforeEach(() => {
  Object.values(mockRouter).forEach((fn) => fn.mockReset());
  setAccessToken("signed-in-token");
});

describe("ChatListScreen", () => {
  it("lists the conversations, the unread count on the one AMPM answered", async () => {
    const closed = conversation({
      id: "018f0000-0000-7000-8000-0000000000c2",
      subject: "Rooms",
      status: "closed",
      unreadCount: 0,
    });
    await renderWithApi(
      <ChatListScreen />,
      routedFetch({ [BASE]: () => ok({ items: [conversation(), closed], nextCursor: null }) }),
    );
    expect(await screen.findByText("Menu tasting")).toBeOnTheScreen();
    expect(screen.getAllByText("Ritu: Saturday works.")).toHaveLength(2);
    expect(screen.getByText("Closed")).toBeOnTheScreen();
    expect(screen.getByLabelText(/Menu tasting\. 1 unread/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`conversation-${CONVERSATION_ID}`));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/chat/[id]",
      params: { id: CONVERSATION_ID },
    });
  });

  it("offers the first conversation when there is none", async () => {
    await renderWithApi(
      <ChatListScreen />,
      routedFetch({ [BASE]: () => ok({ items: [], nextCursor: null }) }),
    );
    expect(await screen.findByText("No conversations yet")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Start a conversation"));
    expect(mockRouter.push).toHaveBeenCalledWith("/portal/chat/new");
  });
});

describe("ChatThreadScreen", () => {
  it("shows the thread oldest first, marks AMPM's reply read and sends a message", async () => {
    const writes: string[] = [];
    await renderWithApi(<ChatThreadScreen conversationId={CONVERSATION_ID} />, threadApi(writes));
    expect(await screen.findByText("Saturday works.")).toBeOnTheScreen();
    expect(screen.getByText("Ritu Kapoor · AMPM")).toBeOnTheScreen();
    expect(screen.getByLabelText(/^You said\. Is March free\?/)).toBeOnTheScreen();
    await waitFor(() => expect(writes).toContain("POST read {}"));
    await fireEvent.changeText(screen.getByTestId("chat-composer-field"), "  Thank you  ");
    await fireEvent.press(screen.getByTestId("chat-composer-send"));
    await waitFor(() => expect(writes).toContain('POST messages {"body":"Thank you"}'));
    await waitFor(() => expect(screen.getByTestId("chat-composer-field").props.value).toBe(""));
  });

  it("says a closed conversation opens again when they write, and offers no Close", async () => {
    await renderWithApi(
      <ChatThreadScreen conversationId={CONVERSATION_ID} />,
      threadApi([], "closed"),
    );
    expect(
      await screen.findByText("This conversation is closed. Write to open it again."),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("thread-close")).toBeNull();
  });

  it("closes the conversation once they confirm", async () => {
    const writes: string[] = [];
    await renderWithApi(<ChatThreadScreen conversationId={CONVERSATION_ID} />, threadApi(writes));
    await fireEvent.press(await screen.findByTestId("thread-close"));
    await fireEvent.press(await screen.findByTestId("thread-close-sheet-confirm"));
    await waitFor(() => expect(writes).toContain("POST close {}"));
  });
});

describe("NewConversationScreen", () => {
  it("opens a conversation about the enquiry and goes straight into it", async () => {
    const sent: string[] = [];
    const api = routedFetch({
      [BASE]: (init) => {
        sent.push(String(init?.body));
        return ok(conversation());
      },
    });
    await renderWithApi(<NewConversationScreen about={{ enquiryId: ENQUIRY_ID }} />, api);
    expect(screen.getByTestId("new-chat-subject").props.value).toBe("About my hotel request");
    await fireEvent.changeText(screen.getByTestId("new-chat-body"), "Can we visit on Sunday?");
    await fireEvent.press(screen.getByTestId("new-chat-send"));
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: "/portal/chat/[id]",
        params: { id: CONVERSATION_ID },
      }),
    );
    expect(JSON.parse(sent[0] ?? "{}")).toEqual({
      subject: "About my hotel request",
      body: "Can we visit on Sunday?",
      hotelEnquiryId: ENQUIRY_ID,
    });
  });
});
