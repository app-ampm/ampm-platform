import { describe, expect, it } from "vitest";

import type { Env } from "../../../env.js";
import { ExpoPushTransport, pushTransportFor, type PushFetch } from "./expo-push.transport.js";

/*
 * The contract with Expo's push API (D-245), against a stand-in for its documented answers:
 * https://docs.expo.dev/push-notifications/sending-notifications/
 */

const TOKENS = [
  "ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]",
  "ExponentPushToken[bbbbbbbbbbbbbbbbbbbbbb]",
];
const MESSAGE = {
  title: "AMPM replied to you",
  body: "Open the conversation to read it.",
  data: { templateKey: "chat.message" },
  collapseId: "notice-1",
};

interface Call {
  readonly url: string;
  readonly init: RequestInit;
}

function expo(status: number, body: unknown) {
  const calls: Call[] = [];
  const fetchFn: PushFetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  };
  return { transport: new ExpoPushTransport("expo-access-token", fetchFn), calls };
}

describe("Expo push transport (contract)", () => {
  it("sends one message a phone with the access token, and answers in their order", async () => {
    const { transport, calls } = expo(200, {
      data: [
        { status: "ok", id: "ticket-1" },
        {
          status: "error",
          message: `"${TOKENS[1]}" is not a registered push notification recipient`,
          details: { error: "DeviceNotRegistered" },
        },
      ],
    });
    expect(await transport.send(TOKENS, MESSAGE)).toEqual([
      { ok: true, ticketId: "ticket-1" },
      { ok: false, code: "DeviceNotRegistered" },
    ]);
    expect(calls[0]?.url).toBe("https://exp.host/--/api/v2/push/send");
    expect(new Headers(calls[0]?.init.headers).get("authorization")).toBe(
      "Bearer expo-access-token",
    );
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual(
      TOKENS.map((to) => ({ to, ...MESSAGE, sound: "default", channelId: "default" })),
    );
  });

  it("reads receipts by id, leaving out those Expo does not have yet", async () => {
    const { transport, calls } = expo(200, {
      data: {
        "ticket-1": { status: "ok" },
        "ticket-2": { status: "error", message: "x", details: { error: "InvalidCredentials" } },
        "ticket-3": { status: "error", message: "x" },
      },
    });
    const receipts = await transport.receipts(["ticket-1", "ticket-2", "ticket-3", "ticket-4"]);
    expect(receipts.get("ticket-1")).toEqual({ ok: true, ticketId: "ticket-1" });
    expect(receipts.get("ticket-2")).toEqual({ ok: false, code: "InvalidCredentials" });
    expect(receipts.get("ticket-3")).toEqual({ ok: false, code: "unknown" });
    expect(receipts.has("ticket-4")).toBe(false);
    expect(calls[0]?.url).toBe("https://exp.host/--/api/v2/push/getReceipts");
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
      ids: ["ticket-1", "ticket-2", "ticket-3", "ticket-4"],
    });
  });

  it("reduces a refused request to a code, never Expo's words", async () => {
    const { transport } = expo(401, {
      errors: [{ code: "UNAUTHORIZED", message: `bad token for ${TOKENS[0]}` }],
    });
    const failure = await transport.send(TOKENS, MESSAGE).catch((error: unknown) => error);
    expect(failure).toMatchObject({ code: "expo_unauthorized", message: "expo_unauthorized" });
  });

  it("reduces an outage, an unreadable answer and a dead network to a code", async () => {
    await expect(expo(503, "<html>").transport.send(TOKENS, MESSAGE)).rejects.toMatchObject({
      code: "expo_503",
    });
    await expect(expo(200, {}).transport.send(TOKENS, MESSAGE)).rejects.toMatchObject({
      code: "expo_200",
    });
    const offline = new ExpoPushTransport("t", async () => {
      throw new Error(`connect failed for ${TOKENS[0]}`);
    });
    await expect(offline.send(TOKENS, MESSAGE)).rejects.toMatchObject({ code: "push_network" });
  });

  it("exists only while Expo is configured", () => {
    const env = (value: object) => value as unknown as Env;
    expect(pushTransportFor(env({ PUSH_PROVIDER: "console" }))()).toBeNull();
    expect(
      pushTransportFor(env({ PUSH_PROVIDER: "expo", EXPO_ACCESS_TOKEN: "t" }))(),
    ).toBeInstanceOf(ExpoPushTransport);
  });
});
