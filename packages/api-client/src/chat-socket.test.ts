import { beforeEach, describe, expect, it, vi } from "vitest";

const made = vi.hoisted(() => [] as Array<Record<string, unknown>>);

vi.mock("socket.io-client", () => ({
  io: vi.fn((url: string, options: Record<string, unknown>) => {
    const socket = {
      url,
      options,
      connected: false,
      active: false,
      connect: vi.fn(),
      disconnect: vi.fn(),
      on: vi.fn(),
    };
    made.push(socket);
    return socket;
  }),
}));

const { acquireChatSocket, chatSocketTarget, releaseChatSocket } = await import("./chat-socket");

describe("chatSocketTarget", () => {
  it("connects to the chat namespace on the API's origin, under the API's own path", () => {
    expect(chatSocketTarget("https://api.example.test")).toEqual({
      url: "https://api.example.test/chat",
      path: "/socket.io",
    });
    expect(chatSocketTarget("https://app.example.test/_api/")).toEqual({
      url: "https://app.example.test/chat",
      path: "/_api/socket.io",
    });
  });
});

describe("the shared chat socket", () => {
  beforeEach(() => {
    made.length = 0;
  });

  it("opens one socket for every user of a connection, and closes it with the last", () => {
    const connection = { baseUrl: "https://api.example.test", getAccessToken: () => "token" };
    const first = acquireChatSocket(connection);
    const second = acquireChatSocket(connection);
    expect(first).toBe(second);
    expect(made).toHaveLength(1);
    expect(made[0]?.["options"]).toMatchObject({
      path: "/socket.io",
      transports: ["websocket", "polling"],
      tryAllTransports: true,
    });

    releaseChatSocket(connection);
    expect(first.disconnect).not.toHaveBeenCalled();
    releaseChatSocket(connection);
    expect(first.disconnect).toHaveBeenCalledOnce();
    acquireChatSocket(connection);
    expect(made).toHaveLength(2);
  });

  it("sends the current token on each connect", async () => {
    let token = "first";
    const connection = { baseUrl: "https://api.example.test", getAccessToken: () => token };
    acquireChatSocket(connection);
    const auth = made[0]?.["options"] as { auth: (send: (data: object) => void) => void };
    token = "refreshed";
    const sent = await new Promise((resolve) => auth.auth(resolve));
    expect(sent).toEqual({ token: "refreshed" });
    releaseChatSocket(connection);
  });
});
