import { setAccessToken } from "@/lib/session";

import { renderWithApi } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { CONVERSATION_ID } from "../chat/chat.fixtures";
import { consoleApi, ME_ID, OTHER_ID, staff, THREAD } from "./chat-console.fixtures";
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
