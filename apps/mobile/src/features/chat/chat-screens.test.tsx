import { setAccessToken } from "@/lib/session";

import { failure, ok, renderWithApi, routedFetch, type Route } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { HOTEL, HOTEL_ID } from "../consultancy/consultancy.fixtures";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { ME_LOCKED } from "../portal/portal.fixtures";
import { CONVERSATION_ID, ENQUIRY_ID, chatMessage, conversation } from "./chat.fixtures";
import { ChatListScreen } from "./chat-list-screen";
import { ChatThreadScreen } from "./chat-thread-screen";
import { NewConversationScreen } from "./new-conversation-screen";

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};
/** Whether the page is the one that shows, or waits under another. */
let mockIsFocused = true;
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useIsFocused: () => mockIsFocused,
  usePreventRemove: () => () => undefined,
}));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));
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
  jest.clearAllMocks();
  mockWindow.width = 390;
  mockIsFocused = true;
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
    expect(screen.getByLabelText(/^Menu tasting\. 1 unread\./)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Rooms\. Closed\./)).toBeOnTheScreen();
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
    expect(await screen.findByText("Ask us anything")).toBeOnTheScreen();
    // One way to start while there is nothing: not a second button in the header.
    expect(screen.queryByTestId("chat-new")).toBeNull();
    await fireEvent.press(screen.getByRole("link", { name: "Write to AMPM" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/portal/chat/new");
  });

  it("says at a desk that a yes in chat decides nothing, with the way to the enquiries", async () => {
    mockWindow.width = 1440;
    await renderWithApi(
      <ChatListScreen />,
      routedFetch({ [BASE]: () => ok({ items: [conversation()], nextCursor: null }) }),
    );
    expect(await screen.findByText("Menu tasting")).toBeOnTheScreen();
    expect(screen.getByText(/A yes in chat doesn’t count as a decision/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "See what needs your yes" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/portal/requests");
    await fireEvent.press(screen.getByRole("link", { name: "New conversation" }));
    expect(mockRouter.push).toHaveBeenLastCalledWith("/portal/chat/new");
  });
});

describe("ChatThreadScreen", () => {
  it("shows the thread oldest first, marks AMPM's reply read and sends a message", async () => {
    const writes: string[] = [];
    await renderWithApi(<ChatThreadScreen conversationId={CONVERSATION_ID} />, threadApi(writes));
    expect(await screen.findByText("Saturday works.")).toBeOnTheScreen();
    const header = within(screen.getByTestId("thread-header"));
    expect(header.getByRole("header", { name: "Ritu Kapoor" })).toBeOnTheScreen();
    expect(header.getByText("Menu tasting")).toBeOnTheScreen();
    expect(screen.getByLabelText(/^You said\. Is March free\?/)).toBeOnTheScreen();
    await waitFor(() => expect(writes).toContain("POST read {}"));
    await fireEvent.changeText(screen.getByTestId("chat-composer-field"), "  Thank you  ");
    await fireEvent.press(screen.getByTestId("chat-composer-send"));
    await waitFor(() => expect(writes).toContain('POST messages {"body":"Thank you"}'));
    await waitFor(() => expect(screen.getByTestId("chat-composer-field").props.value).toBe(""));
  });

  it("leaves AMPM's reply unread while another page lies over it", async () => {
    mockIsFocused = false;
    const writes: string[] = [];
    await renderWithApi(<ChatThreadScreen conversationId={CONVERSATION_ID} />, threadApi(writes));
    expect(await screen.findByText("Saturday works.")).toBeOnTheScreen();
    expect(writes).toEqual([]);
    // The page comes back up: the next time it draws, the reply is on screen and is marked read.
    mockIsFocused = true;
    await fireEvent.changeText(screen.getByTestId("chat-composer-field"), "Hello");
    await waitFor(() => expect(writes).toContain("POST read {}"));
  });

  it("says a closed conversation opens again when they write, and offers no Close", async () => {
    await renderWithApi(
      <ChatThreadScreen conversationId={CONVERSATION_ID} />,
      threadApi([], "closed"),
    );
    expect(
      await screen.findByText("This one is closed. Write to open it again."),
    ).toBeOnTheScreen();
    expect(screen.getByText("Menu tasting, closed")).toBeOnTheScreen();
    expect(screen.getByTestId("chat-composer-field")).toBeEnabled();
    expect(screen.queryByTestId("thread-close")).toBeNull();
  });

  it("closes the conversation once they confirm", async () => {
    const writes: string[] = [];
    await renderWithApi(<ChatThreadScreen conversationId={CONVERSATION_ID} />, threadApi(writes));
    await fireEvent.press(await screen.findByTestId("thread-close"));
    await fireEvent.press(await screen.findByTestId("thread-close-sheet-confirm"));
    await waitFor(() => expect(writes).toContain("POST close {}"));
  });

  it("goes back to where they were, or to the list when nothing is behind", async () => {
    await renderWithApi(<ChatThreadScreen conversationId={CONVERSATION_ID} />, threadApi([]));
    await fireEvent.press(await screen.findByRole("button", { name: "Back" }));
    expect(mockRouter.back).toHaveBeenCalled();
    mockRouter.canGoBack.mockReturnValueOnce(false);
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(mockRouter.replace).toHaveBeenCalledWith("/portal/chat");
  });

  it("stands beside the other conversations at a desk", async () => {
    mockWindow.width = 1440;
    const rooms = conversation({ id: "018f0000-0000-7000-8000-0000000000c2", subject: "Rooms" });
    const thread = threadApi([]);
    await renderWithApi(<ChatThreadScreen conversationId={CONVERSATION_ID} />, (input, init) =>
      /conversations(\?|$)/.test(String(input))
        ? Promise.resolve(ok({ items: [conversation(), rooms], nextCursor: null }))
        : thread(input, init),
    );
    expect(await screen.findByText("Saturday works.")).toBeOnTheScreen();
    const others = within(await screen.findByTestId("chat-others"));
    await fireEvent.press(await others.findByTestId(`chat-other-${rooms.id}`));
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/portal/chat/[id]",
      params: { id: rooms.id },
    });
    // The one that is open is not among the others.
    expect(others.queryByTestId(`chat-other-${CONVERSATION_ID}`)).toBeNull();
  });
});

describe("NewConversationScreen", () => {
  it("keeps its example under the box, where it can't be taken for what they wrote", async () => {
    await renderWithApi(<NewConversationScreen about={{}} />, routedFetch({}));
    expect(screen.getByTestId("new-chat-subject")).not.toHaveProp("placeholder");
    expect(screen.getByText("A few words, like “Visiting a hotel”")).toBeOnTheScreen();
    expect(screen.getByTestId("new-chat-body")).not.toHaveProp("placeholder");
  });

  it("needs both a subject and a message before it can be sent", async () => {
    await renderWithApi(<NewConversationScreen about={{}} />, routedFetch({}));
    expect(screen.getByTestId("new-chat-send")).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId("new-chat-subject"), "Parking");
    expect(screen.getByTestId("new-chat-send")).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId("new-chat-body"), "Is there any?");
    expect(screen.getByTestId("new-chat-send")).toBeEnabled();
  });

  it("starts from the hotel's name, and keeps the words when they do not reach AMPM", async () => {
    const api = routedFetch({
      [`/hotels/${HOTEL_ID}`]: () => ok(HOTEL),
      [BASE]: () => failure("internal", 500),
    });
    await renderWithApi(<NewConversationScreen about={{ hotelId: HOTEL_ID }} />, api);
    await waitFor(() =>
      expect(screen.getByTestId("new-chat-subject").props.value).toBe("The Lake Pavilion"),
    );
    await fireEvent.changeText(screen.getByTestId("new-chat-body"), "Is there parking?");
    await fireEvent.press(screen.getByTestId("new-chat-send"));
    expect(await screen.findByText("internal")).toBeOnTheScreen();
    expect(screen.getByTestId("new-chat-body").props.value).toBe("Is there parking?");
  });

  it("opens a conversation about the enquiry and goes straight into it", async () => {
    const sent: string[] = [];
    const api = routedFetch({
      [BASE]: (init) => {
        sent.push(String(init?.body));
        return ok(conversation());
      },
    });
    await renderWithApi(<NewConversationScreen about={{ enquiryId: ENQUIRY_ID }} />, api);
    expect(screen.getByTestId("new-chat-subject").props.value).toBe("My hotel enquiry");
    await fireEvent.changeText(screen.getByTestId("new-chat-body"), "Can we visit on Sunday?");
    await fireEvent.press(screen.getByTestId("new-chat-send"));
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: "/portal/chat/[id]",
        params: { id: CONVERSATION_ID },
      }),
    );
    expect(JSON.parse(sent[0] ?? "{}")).toEqual({
      subject: "My hotel enquiry",
      body: "Can we visit on Sunday?",
      hotelEnquiryId: ENQUIRY_ID,
    });
  });

  /** A family's API: their weddings, and each conversation they open. */
  const familyApi = (weddings: readonly unknown[], sent: unknown[]) =>
    routedFetch({
      "/me": () => ok(onWedding(ME_LOCKED)),
      "/projects/weddings": () => ok({ items: weddings }),
      [BASE]: (init) => {
        sent.push(JSON.parse(String(init?.body)));
        return ok(conversation());
      },
    });
  const write = async () => {
    await fireEvent.changeText(screen.getByTestId("new-chat-subject"), "Rooms");
    await fireEvent.changeText(screen.getByTestId("new-chat-body"), "How many are left?");
  };

  it("asks a family on two weddings which one it is about, and says it to AMPM (D-315)", async () => {
    const sent: unknown[] = [];
    const second = { ...OWN_WEDDING, id: ENQUIRY_ID, name: "Meera & Dev" };
    const api = familyApi([OWN_WEDDING, second], sent);
    await renderWithApi(<NewConversationScreen about={{}} />, api);
    const which = await screen.findByTestId("new-chat-wedding");
    await write();
    expect(screen.getByTestId("new-chat-send")).toBeDisabled();
    await fireEvent.press(which);
    await fireEvent.press(await screen.findByRole("radio", { name: "Meera & Dev" }));
    await fireEvent.press(screen.getByTestId("new-chat-send"));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ projectId: second.id });
  });

  it("starts from the name of the function a family asks to change, theirs to reword", async () => {
    const sent: unknown[] = [];
    const about = { projectId: OWN_WEDDING.id, subject: "Sangeet" };
    await renderWithApi(<NewConversationScreen about={about} />, familyApi([OWN_WEDDING], sent));
    expect(await screen.findByDisplayValue("Sangeet")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("new-chat-body"), "Can it start at eight?");
    await fireEvent.press(screen.getByTestId("new-chat-send"));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ projectId: OWN_WEDDING.id, subject: "Sangeet" });
  });

  it("carries the wedding it was opened from, and asks nothing of a family on one", async () => {
    const sent: unknown[] = [];
    const about = { projectId: OWN_WEDDING.id };
    await renderWithApi(<NewConversationScreen about={about} />, familyApi([OWN_WEDDING], sent));
    await write();
    await fireEvent.press(screen.getByTestId("new-chat-send"));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ projectId: OWN_WEDDING.id });
    expect(screen.queryByTestId("new-chat-wedding")).toBeNull();
  });
});
