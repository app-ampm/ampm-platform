import { CHAT_SOCKET_NAMESPACE } from "@ampm/core";
import { io, type Socket } from "socket.io-client";

import type { ApiConnection } from "./provider";

/**
 * Where the chat socket connects: the API's origin with the `/chat` namespace, and Socket.IO's path
 * under the API's own path, so an API served under a prefix (`https://site/_api`) is reached at
 * `/_api/socket.io` as its REST routes are at `/_api/...`.
 *
 * @example
 * chatSocketTarget("https://app.example/_api"); // { url: "https://app.example/chat", path: "/_api/socket.io" }
 */
export function chatSocketTarget(baseUrl: string): { url: string; path: string } {
  const base = new URL(baseUrl);
  const prefix = base.pathname.replace(/\/+$/, "");
  return { url: `${base.origin}${CHAT_SOCKET_NAMESPACE}`, path: `${prefix}/socket.io` };
}

/** After a refused handshake (signed out, a token that expired), try again this much later. */
const RETRY_AFTER_REFUSAL_MS = 10_000;

interface Shared {
  readonly socket: Socket;
  users: number;
  retry: ReturnType<typeof setTimeout> | null;
}

const shared = new WeakMap<ApiConnection, Shared>();

function open(connection: ApiConnection): Shared {
  const target = chatSocketTarget(connection.baseUrl);
  const socket = io(target.url, {
    path: target.path,
    // A WebSocket first. Where a proxy on the way refuses one (Plesk's nginx on AMPM's server, D-249),
    // long-polling over ordinary requests, which needs sticky sessions if the API ever runs as several
    // instances.
    transports: ["websocket", "polling"],
    tryAllTransports: true,
    autoConnect: false,
    // Asked on every (re)connect, so a refreshed token is the one sent.
    auth: (send) => {
      void Promise.resolve(connection.getAccessToken?.() ?? null).then((token) => send({ token }));
    },
  });
  const entry: Shared = { socket, users: 0, retry: null };
  socket.on("connect_error", () => {
    // A refused handshake is not retried by Socket.IO itself; try again while someone still listens.
    if (socket.active || entry.retry) return;
    entry.retry = setTimeout(() => {
      entry.retry = null;
      if (entry.users > 0) socket.connect();
    }, RETRY_AFTER_REFUSAL_MS);
  });
  return entry;
}

/**
 * The app's one chat socket for this API connection, opened on first use and closed when the last
 * user lets go; every hook that listens shares it.
 *
 * @example
 * const socket = acquireChatSocket(connection);
 * // ...
 * releaseChatSocket(connection);
 */
export function acquireChatSocket(connection: ApiConnection): Socket {
  const entry = shared.get(connection) ?? open(connection);
  shared.set(connection, entry);
  entry.users += 1;
  if (!entry.socket.connected && !entry.socket.active) entry.socket.connect();
  return entry.socket;
}

export function releaseChatSocket(connection: ApiConnection): void {
  const entry = shared.get(connection);
  if (!entry) return;
  entry.users -= 1;
  if (entry.users > 0) return;
  if (entry.retry) clearTimeout(entry.retry);
  entry.socket.disconnect();
  shared.delete(connection);
}
