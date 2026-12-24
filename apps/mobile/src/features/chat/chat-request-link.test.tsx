import type { MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { ok, renderWithApi, routedFetch, type Route } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { onWedding } from "../own-weddings/own-weddings.fixtures";
import { ME_LOCKED } from "../portal/portal.fixtures";
import { CONVERSATION_ID, chatMessage, conversation } from "./chat.fixtures";
import { ChatThreadScreen } from "./chat-thread-screen";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useIsFocused: () => true,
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

const THREAD = `/chat/conversations/${CONVERSATION_ID}`;
const MINE = chatMessage({
  id: "018f0000-0000-7000-8000-0000000000b1",
  senderType: "client",
  senderName: "Ananya Mehra",
  mine: true,
  body: "Is March free?",
});
const MADE = {
  id: "018f0000-0000-7000-8000-0000000000d7",
  messageId: MINE.id,
  number: 31,
  title: "Is March free?",
  status: "under_review",
};

/** Opens the family's thread, and says which paths it asked for. */
async function open(me: MeResponse): Promise<readonly string[]> {
  const asked: string[] = [];
  const kept =
    (path: string, data: unknown): Route =>
    () => {
      asked.push(path);
      return ok(data);
    };
  await renderWithApi(
    <ChatThreadScreen conversationId={CONVERSATION_ID} />,
    routedFetch({
      "/me": kept("/me", me),
      [THREAD]: () => ok(conversation({ unreadCount: 0 })),
      [`${THREAD}/messages`]: () => ok({ items: [MINE], nextCursor: null }),
      [`${THREAD}/read`]: () => ok({ marked: 0 }),
      [`${THREAD}/requests`]: kept("requests", { items: [MADE] }),
    }),
  );
  expect(await screen.findByText(MINE.body)).toBeOnTheScreen();
  await waitFor(() => expect(asked).toContain("/me"));
  return asked;
}

beforeEach(() => {
  mockPush.mockReset();
  setAccessToken("signed-in-token");
});

describe("a chat message AMPM made a request of (AC-37.2, D-321)", () => {
  it("links to the request, and says where it stands", async () => {
    await open({ ...onWedding(ME_LOCKED), features: ["weddings"] });
    const link = await screen.findByTestId(`chat-request-${MADE.id}`);
    expect(link).toHaveTextContent("Request 31, being checked");
    await fireEvent.press(link);
    expect(mockPush).toHaveBeenCalledWith(`/portal/wedding/requests/${MADE.id}`);
  });

  it("asks for none while weddings are switched off", async () => {
    const asked = await open({ ...ME_LOCKED, features: [] });
    expect(asked).not.toContain("requests");
    expect(screen.queryByTestId(`chat-request-${MADE.id}`)).toBeNull();
  });
});
