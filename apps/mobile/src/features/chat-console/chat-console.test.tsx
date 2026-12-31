import { setAccessToken } from "@/lib/session";

import { failure, ok, renderWithApi } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { CONVERSATION_ID } from "../chat/chat.fixtures";
import { weddingFixture } from "../weddings/weddings.test-utils";
import {
  BASE,
  consoleApi,
  CONTEXT,
  ME_ID,
  OTHER_ID,
  staff,
  THREAD,
  type Route,
  WAITING,
  WAITING_ONLY,
} from "./chat-console.fixtures";
import { ChatConsoleScreen } from "./chat-console-screen";
import { ChatConversationScreen } from "./chat-conversation-screen";

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  setParams: jest.fn(),
  dismissTo: jest.fn(),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useIsFocused: () => true }));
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

beforeEach(() => {
  Object.values(mockRouter).forEach((fn) => fn.mockReset());
  mockWindow.width = 390;
  setAccessToken("signed-in-token");
});

describe("ChatConsoleScreen (TW-98)", () => {
  it("counts who waits, marks the one nobody has taken in time, and switches views", async () => {
    await renderWithApi(<ChatConsoleScreen view="active" />, consoleApi(staff(["SM"]), []));
    expect(await screen.findByText("One waiting")).toBeOnTheScreen();
    expect(await screen.findByText("Late after 15 minutes with nobody on it")).toBeOnTheScreen();
    expect(await screen.findByText("30 min")).toBeOnTheScreen();
    expect(screen.getByText("Is March free?")).toBeOnTheScreen();
    expect(screen.getByText("Answered")).toBeOnTheScreen();
    expect(screen.getAllByText("No owner").length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId("console-views-mine"));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ view: "mine" });
    await fireEvent.press(screen.getByTestId("console-views-waiting"));
    expect(mockRouter.setParams).toHaveBeenLastCalledWith({ view: undefined });
    await fireEvent.press(screen.getByTestId(`console-row-${CONVERSATION_ID}`));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/chat/[id]",
      params: { id: CONVERSATION_ID, view: "active" },
    });
  });

  it("reads a row as one sentence: who, what about, how long, that it is late, and the words", async () => {
    await renderWithApi(<ChatConsoleScreen view="waiting" />, consoleApi(staff(["SM"]), []));
    const row = await screen.findByTestId(`console-row-${CONVERSATION_ID}`);
    expect(row.props.accessibilityLabel).toMatch(
      /^Mehra family\. .+\. Waiting 30 min\. Late\. No owner\. Is March free\?$/,
    );
  });

  it("says everyone has an answer when nobody waits", async () => {
    const nobody = { [`GET ${WAITING_ONLY}`]: () => ok({ items: [], nextCursor: null }) };
    await renderWithApi(
      <ChatConsoleScreen view="waiting" />,
      consoleApi(staff(["SM"]), [], "ok", nobody),
    );
    expect(await screen.findByText("Everyone has an answer")).toBeOnTheScreen();
    expect(screen.getByText("Nobody’s waiting")).toBeOnTheScreen();
  });

  it.each([
    ["waiting", "Everyone has an answer"],
    ["mine", "You have no open chats"],
    ["unassigned", "Every chat has someone"],
    ["active", "No open chats"],
    ["closed", "Nothing closed yet"],
  ] as const)("shows a role on no wedding the ordinary empty %s view", async (view, title) => {
    const none = () => ok({ items: [], nextCursor: null });
    const nothing = { [`GET ${BASE}`]: none, [`GET ${WAITING_ONLY}`]: none };
    const api = consoleApi(staff(["VC"]), [], "ok", nothing);
    await renderWithApi(<ChatConsoleScreen view={view} />, api);
    expect(await screen.findByText(title)).toBeOnTheScreen();
    expect(await screen.findByText("Nobody’s waiting")).toBeOnTheScreen();
  });

  it("keeps whom the queue is searched for in the address", async () => {
    await renderWithApi(<ChatConsoleScreen view="mine" />, consoleApi(staff(["SM"]), []));
    await fireEvent.changeText(screen.getByLabelText("Search the chats"), " Mehra ");
    await waitFor(() => expect(mockRouter.setParams).toHaveBeenCalledWith({ q: "Mehra" }));
  });

  it("looks among every chat, whichever view is open, and holds the search as one opens", async () => {
    const asked: string[] = [];
    const api = consoleApi(staff(["SM"]), []);
    const listening: typeof api = (input, init) => {
      asked.push(String(input));
      return api(input, init);
    };
    await renderWithApi(<ChatConsoleScreen view="mine" words="Mehra" />, listening);
    await fireEvent.press(await screen.findByTestId(`console-row-${CONVERSATION_ID}`));
    expect(asked.some((address) => address.endsWith("?status=all&q=Mehra"))).toBe(true);
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/chat/[id]",
      params: { id: CONVERSATION_ID, view: "mine", q: "Mehra" },
    });
    expect(mockRouter.setParams).not.toHaveBeenCalled();
  });

  it("says that it found none", async () => {
    const none = { [`GET ${BASE}`]: () => ok({ items: [], nextCursor: null }) };
    const api = consoleApi(staff(["SM"]), [], "ok", none);
    await renderWithApi(<ChatConsoleScreen view="mine" words="nobody" />, api);
    expect(await screen.findByText("No chat found")).toBeOnTheScreen();
  });

  it("asks for a choice beside the queue at a desk, and opens it in place of the page", async () => {
    mockWindow.width = 1440;
    await renderWithApi(<ChatConsoleScreen view="waiting" />, consoleApi(staff(["SM"]), []));
    expect(await screen.findByText("Choose a chat")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId(`console-row-${CONVERSATION_ID}`));
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/chat/[id]",
      params: { id: CONVERSATION_ID },
    });
  });
});

describe("ChatConversationScreen (TW-98)", () => {
  it("goes back to the Inbox's list of everyone when it was opened there", async () => {
    await renderWithApi(
      <ChatConversationScreen conversationId={CONVERSATION_ID} view="waiting" isFromInbox />,
      consoleApi(staff(["SM"]), []),
    );
    await fireEvent.press(await screen.findByLabelText("Back to the inbox"));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/inbox");
  });

  it("takes the chat, fills a quick answer and sends it", async () => {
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

  it("tells a role that may only read that it cannot reply, and offers no change of owner", async () => {
    await renderWithApi(
      <ChatConversationScreen conversationId={CONVERSATION_ID} view="active" />,
      consoleApi(staff(["FA"]), [], "refused"),
    );
    expect(await screen.findByText("You can read this chat, but not reply.")).toBeOnTheScreen();
    expect(screen.queryByTestId("console-composer")).toBeNull();
    expect(screen.queryByTestId("console-take")).toBeNull();
    await fireEvent.press(screen.getByTestId("console-show-client"));
    expect(await screen.findByLabelText("Owner: Nobody")).toBeOnTheScreen();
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

  it("fills a saved reply from its sheet at a desk, and sends it", async () => {
    mockWindow.width = 1440;
    const writes: string[] = [];
    await renderWithApi(
      <ChatConversationScreen conversationId={CONVERSATION_ID} view="waiting" />,
      consoleApi(staff(["SM"]), writes),
    );
    await fireEvent.press(await screen.findByTestId("console-saved-replies"));
    await fireEvent.press(await screen.findByTestId("console-saved-0"));
    await fireEvent.press(screen.getByRole("button", { name: "Send reply" }));
    await waitFor(() =>
      expect(writes).toContain(`POST ${THREAD}/messages {"body":"Could you share your dates?"}`),
    );
  });

  it("hands the chat over, closes it, and opens the client's account from beside it", async () => {
    mockWindow.width = 1440;
    const writes: string[] = [];
    await renderWithApi(
      <ChatConversationScreen conversationId={CONVERSATION_ID} view="waiting" />,
      consoleApi(staff(["SM"]), writes),
    );
    await fireEvent.press(await screen.findByTestId("console-assign"));
    await fireEvent.press(await screen.findByTestId(`console-assign-option-${ME_ID}`));
    await waitFor(() =>
      expect(writes).toContain(`PATCH ${THREAD}/assignment {"assignedUserId":"${ME_ID}"}`),
    );
    await fireEvent.press(screen.getByTestId("console-close"));
    await waitFor(() => expect(writes.some((write) => write.includes("close"))).toBe(true));
    await fireEvent.press(screen.getByTestId("console-open-account"));
    expect(mockRouter.push).toHaveBeenCalledWith(`/leads/accounts/${CONTEXT.account.id}`);
  });

  it("keeps who the client is behind a button where there is no room for a column", async () => {
    mockWindow.width = 1100;
    await renderWithApi(
      <ChatConversationScreen conversationId={CONVERSATION_ID} view="waiting" />,
      consoleApi(staff(["SM"]), []),
    );
    await fireEvent.press(await screen.findByTestId("console-show-client"));
    expect(await screen.findByText("Hotel Discovery")).toBeOnTheScreen();
  });

  const WEDDING = weddingFixture();
  const weddingChat = async (features: readonly string[], answer: Route) => {
    mockWindow.width = 1440;
    const asked = jest.fn(answer);
    await renderWithApi(
      <ChatConversationScreen conversationId={CONVERSATION_ID} view="waiting" />,
      consoleApi(
        { ...staff(["SM"]), features: [...features] },
        [],
        "ok",
        { [`GET /projects-admin/weddings/${WEDDING.id}`]: asked },
        { ...WAITING, projectId: WEDDING.id },
      ),
    );
    await screen.findByTestId("console-open-account");
    return asked;
  };

  it("says which wedding the chat is about, and opens it (D-315)", async () => {
    await weddingChat(["weddings"], () => ok(WEDDING));
    expect(await screen.findByText("Ananya & Kabir")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("console-open-wedding"));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]",
      params: { projectId: WEDDING.id },
    });
  });

  it("says nothing of a wedding that is not theirs to read, or while weddings are off", async () => {
    const refused = await weddingChat(["weddings"], () => failure("not_found", 404));
    await waitFor(() => expect(refused).toHaveBeenCalled());
    expect(screen.queryByTestId("console-open-wedding")).toBeNull();
    const asked = await weddingChat([], () => ok(WEDDING));
    expect(asked).not.toHaveBeenCalled();
  });
});
