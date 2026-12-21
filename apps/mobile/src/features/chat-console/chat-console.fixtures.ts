import type {
  ChatConsoleView,
  ConversationContextView,
  ConversationView,
  MeResponse,
  StaffRoleCode,
} from "@ampm/core";

import { failure, ok, TEST_API_BASE } from "../../test/api";
import { chatMessage, conversation, CONVERSATION_ID } from "../chat/chat.fixtures";

/*
 * The staff chat console's API in tests (TW-98, D-223, D-225): a member of staff's /me, the console's
 * settings, a queue of two, one thread with a client's message, its client panel and assignees.
 */

export const ME_ID = "018f0000-0000-7000-8000-00000000f00d";
export const OTHER_ID = "018f0000-0000-7000-8000-0000000000c9";
export const BASE = "/chat/conversations";
/** The clients who wait for AMPM: the inbox's title and its first view. */
export const WAITING_ONLY = `${BASE}?status=open`;
export const THREAD = `${BASE}/${CONVERSATION_ID}`;

export function staff(roles: StaffRoleCode[]): MeResponse {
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
export const CONTEXT: ConversationContextView = {
  account: { id: "018f0000-0000-7000-8000-0000000000a1", name: "Mehra family", status: "active" },
  subscription: { planName: "Hotel Discovery", status: "active", endsAt: null },
  enquiries: [],
  hotel: null,
};
// The client asked 30 minutes ago and nobody holds it: past the 15 configured minutes.
export const WAITING = conversation({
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

/** A route's answer, given the request body. */
export type Route = (body: string) => Response;

/**
 * The console's API for a staff member, recording each write as "METHOD path body"; `extra` adds or
 * replaces routes, and `thread` is the open conversation as the API returns it.
 */
export function consoleApi(
  me: MeResponse,
  writes: string[],
  assignees: "ok" | "refused" = "ok",
  extra: Record<string, Route> = {},
  thread: ConversationView = WAITING,
) {
  const routes: Record<string, Route> = {
    "GET /me": () => ok(me),
    "GET /chat/console": () => ok(SETTINGS),
    [`GET ${BASE}`]: () => ok({ items: [WAITING, OTHER], nextCursor: null }),
    [`GET ${WAITING_ONLY}`]: () => ok({ items: [WAITING], nextCursor: null }),
    [`GET ${THREAD}`]: () => ok(thread),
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
    ...extra,
  };
  return (input: RequestInfo | URL, init?: RequestInit) => {
    const [address = "", query = ""] = String(input).replace(TEST_API_BASE, "").split("?");
    const path = query.includes("status=open") ? `${address}?status=open` : address;
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? init.body : "";
    if (method !== "GET") writes.push(`${method} ${path} ${body}`.trim());
    const route = routes[`${method} ${path}`];
    return Promise.resolve(route ? route(body) : failure("not_found", 404));
  };
}
