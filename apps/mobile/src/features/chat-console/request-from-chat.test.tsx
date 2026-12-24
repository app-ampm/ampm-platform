import type { ConversationRequest } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { failure, ok, renderWithApi } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { chatMessage } from "../chat/chat.fixtures";
import { ChatConversationScreen } from "./chat-conversation-screen";
import { consoleApi, staff, THREAD, WAITING, type Route } from "./chat-console.fixtures";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    push: mockPush,
    replace: jest.fn(),
    setParams: jest.fn(),
    dismissTo: jest.fn(),
  }),
  useIsFocused: () => true,
}));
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

const id = (last: string) => `018f0000-0000-7000-8000-0000000007${last}`;
const FIRST = { id: id("01"), name: "Ananya & Kabir" };
const SECOND = { id: id("02"), name: "Meera & Dev" };
const MESSAGE_ID = id("11");
const MADE: ConversationRequest = {
  id: id("21"),
  messageId: MESSAGE_ID,
  number: 31,
  title: "Is March free?",
  status: "submitted",
};
const LONG = `${"Could the band start later, ".repeat(4)}please?`;

const said = (body = "Is March free?") =>
  ok({
    items: [chatMessage({ id: MESSAGE_ID, senderType: "client", senderName: "Ananya", body })],
    nextCursor: null,
  });

interface Console {
  readonly weddings?: readonly { readonly id: string; readonly name: string }[];
  readonly made?: readonly ConversationRequest[];
  readonly features?: string[];
  readonly extra?: Record<string, Route>;
}

async function open({
  weddings = [FIRST],
  made = [],
  features = ["weddings"],
  extra = {},
}: Console = {}) {
  const writes: string[] = [];
  const api = consoleApi({ ...staff(["SM"]), features }, writes, "ok", {
    [`GET ${THREAD}/messages`]: () => said(),
    [`GET ${THREAD}/weddings`]: () => ok({ items: weddings }),
    [`GET ${THREAD}/requests`]: () => ok({ items: made }),
    [`POST ${THREAD}/requests`]: () => ok(MADE),
    ...extra,
  });
  await renderWithApi(<ChatConversationScreen conversationId={WAITING.id} view="waiting" />, api);
  // On a phone, what a chat may become is in the client's sheet.
  await fireEvent.press(await screen.findByTestId("console-show-client"));
  await screen.findByTestId("console-client-panel");
  return writes;
}

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const bodyOf = (write: string | undefined): unknown =>
  JSON.parse(write?.split(" ").slice(2).join(" ") ?? "null");

beforeEach(() => {
  mockPush.mockReset();
  setAccessToken("signed-in-token");
});

describe("Make it a request (TW-98, AC-37.2, D-321)", () => {
  it("makes one of the client's message, for their one wedding", async () => {
    const writes = await open();
    await press("console-make-request");
    const sheet = within(await screen.findByTestId("chat-request-sheet"));
    // One wedding needs no choosing, and a short message is said once.
    expect(sheet.queryByTestId("chat-request-wedding")).toBeNull();
    expect(sheet.queryByText("“Is March free?”")).toBeNull();
    await fireEvent.press(sheet.getByText("A change"));
    await fireEvent.press(sheet.getByTestId("request-about-money"));
    await press("chat-request-submit");
    expect(await screen.findByText("It’s request 31, and they know")).toBeOnTheScreen();
    expect(writes).toHaveLength(1);
    expect(writes[0]).toContain(`POST ${THREAD}/requests`);
    expect(bodyOf(writes[0])).toEqual({
      messageId: MESSAGE_ID,
      projectId: FIRST.id,
      requestType: "change_request",
      topic: "money",
      functionId: null,
    });
  });

  it("asks which wedding where they have more than one, and shows a long message in full", async () => {
    const writes = await open({
      weddings: [FIRST, SECOND],
      extra: { [`GET ${THREAD}/messages`]: () => said(LONG) },
    });
    await press("console-make-request");
    expect(await screen.findByText(`“${LONG}”`)).toBeOnTheScreen();
    await press("chat-request-submit");
    expect(await screen.findByText("Choose which wedding it’s for")).toBeOnTheScreen();
    expect(writes).toHaveLength(0);
    await press("chat-request-wedding");
    await fireEvent.press(await screen.findByText(SECOND.name));
    await press("chat-request-submit");
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(bodyOf(writes[0])).toMatchObject({ projectId: SECOND.id });
  });

  it("stays open and says why when somebody has just made it one", async () => {
    await open({
      extra: {
        [`POST ${THREAD}/requests`]: () =>
          failure("conflict", 409, "This message is a request already"),
      },
    });
    await press("console-make-request");
    await press("chat-request-submit");
    expect(await screen.findByText("This message is a request already")).toBeOnTheScreen();
    expect(screen.getByTestId("chat-request-submit")).toBeOnTheScreen();
  });

  it("links the message to the request it became, and makes no second one of it", async () => {
    await open({ made: [{ ...MADE, status: "under_review" }] });
    expect(screen.queryByTestId("console-make-request")).toBeNull();
    const link = await screen.findByTestId(`chat-request-${MADE.id}`);
    expect(link).toHaveTextContent("Request 31, being checked");
    await fireEvent.press(link);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/requests/[requestId]",
      params: { requestId: MADE.id },
    });
  });

  it.each([
    ["the client has no wedding with AMPM", { weddings: [] }],
    ["weddings are switched off", { features: [] }],
  ] as const)("offers nothing while %s", async (_why, console) => {
    await open({ ...console, ...("features" in console ? { features: [] } : {}) } as Console);
    expect(await screen.findByText("Close this chat")).toBeOnTheScreen();
    expect(screen.queryByTestId("console-make-request")).toBeNull();
  });
});
