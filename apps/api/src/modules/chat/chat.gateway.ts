import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from "@nestjs/websockets";
import {
  AppError,
  CHAT_SOCKET_EVENTS,
  CHAT_SOCKET_NAMESPACE,
  chatRoomRequest,
  errors,
  type ChatSocketAck,
  type ChatTypingNotice,
} from "@ampm/core";
import type { Namespace, Socket } from "socket.io";

import { AppLogger } from "../../common/logger.service.js";
import { SocketChecked } from "../../policy/decorators.js";
import { RateLimitStore } from "../../common/rate-limit/rate-limit.store.js";
import { ChatAccess } from "./chat-access.js";
import { ChatEvents } from "./chat-events.js";
import { accountRoom, conversationRoom, userRoom } from "./chat-rooms.js";
import { ChatSocketAuth, type SocketCaller } from "./chat-socket-auth.js";
import {
  endsSocket,
  refusal,
  SOCKET_CONNECTS_PER_MINUTE,
  SOCKET_EVENTS_PER_MINUTE,
  SWEEP_EVERY_MS,
  TYPING_EVERY_MS,
  type ChatSocketData,
} from "./chat-socket-state.js";

const MINUTE_MS = 60_000;

/**
 * Live chat's real-time channel (Q20, W4 slice 4b, D-221): Socket.IO on the API's `/chat` namespace.
 * A socket connects with the app's access token, checked as a request is (ChatSocketAuth), and joins
 * its user's room (and a client its account's) for list changes. It follows a conversation only after
 * the same read check as REST (ChatAccess), and types only where it may reply. Every event re-checks
 * the caller, and a timer re-checks every socket's session and reach, leaving what it lost; Redis (the
 * adapter in socket.setup.ts) carries the rooms between instances. Messages are sent over REST.
 */
@Injectable()
@SocketChecked()
@WebSocketGateway({ namespace: CHAT_SOCKET_NAMESPACE })
export class ChatGateway implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy {
  private server: Namespace | null = null;
  private sweeper: NodeJS.Timeout | null = null;
  /** Each accepted socket's caller and follows; a socket the handshake refused has none. */
  private readonly states = new WeakMap<Socket, ChatSocketData>();

  constructor(
    private readonly auth: ChatSocketAuth,
    private readonly access: ChatAccess,
    private readonly events: ChatEvents,
    private readonly limits: RateLimitStore,
    private readonly logger: AppLogger,
  ) {}

  afterInit(server: Namespace): void {
    this.server = server;
    this.events.attach(server);
    // Refuse the handshake itself, so the app sees `connect_error` with the reason and its code.
    server.use((socket, next) => {
      this.accept(socket).then(
        () => next(),
        (error: unknown) =>
          next(Object.assign(new Error(refusalMessage(error)), { data: refusal(error) })),
      );
    });
    this.sweeper = setInterval(() => void this.sweep(), SWEEP_EVERY_MS);
    this.sweeper.unref();
  }

  async handleConnection(socket: Socket): Promise<void> {
    const state = this.state(socket);
    await socket.join(userRoom(state.userId));
    if (state.side === "client") {
      const { principal } = await this.auth.check(state.token, false);
      await socket.join(accountRoom(await this.access.clientAccount(principal, "read")));
    }
  }

  onModuleDestroy(): void {
    if (this.sweeper) clearInterval(this.sweeper);
  }

  @SubscribeMessage(CHAT_SOCKET_EVENTS.join)
  join(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<ChatSocketAck> {
    return this.handle(socket, body, async (caller, state, conversationId) => {
      await this.access.conversation(caller.principal, conversationId, "read");
      await socket.join(conversationRoom(conversationId, state.side));
      if (!state.joined.includes(conversationId)) state.joined.push(conversationId);
    });
  }

  @SubscribeMessage(CHAT_SOCKET_EVENTS.leave)
  leave(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<ChatSocketAck> {
    return this.handle(socket, body, async (_caller, state, conversationId) => {
      await this.forget(socket, state, conversationId);
    });
  }

  @SubscribeMessage(CHAT_SOCKET_EVENTS.typing)
  typing(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<ChatSocketAck> {
    return this.handle(socket, body, async (caller, state, conversationId) => {
      const now = Date.now();
      if (now - (state.typedAt[conversationId] ?? 0) < TYPING_EVERY_MS) return;
      if (!state.joined.includes(conversationId)) throw errors.notFound("No such conversation");
      await this.access.conversation(caller.principal, conversationId, "create");
      state.typedAt[conversationId] = now;
      const notice: ChatTypingNotice = { conversationId, side: state.side, name: state.name };
      const other = state.side === "client" ? "staff" : "client";
      socket.to(conversationRoom(conversationId, other)).emit(CHAT_SOCKET_EVENTS.typing, notice);
    });
  }

  /**
   * Re-checks every socket on this instance: a socket whose session ended (sign-out, a suspension, a
   * role change, idle) is cut off, and one that lost a conversation's reach leaves it. Public for the
   * e2e suite, which does not wait a minute.
   */
  async sweep(): Promise<void> {
    if (!this.server) return;
    for (const socket of this.server.sockets.values()) {
      try {
        const state = this.state(socket);
        const caller = await this.auth.check(state.token, false);
        for (const conversationId of [...state.joined]) {
          await this.access
            .conversation(caller.principal, conversationId, "read")
            .catch(() => this.forget(socket, state, conversationId));
        }
      } catch {
        socket.disconnect(true);
      }
    }
  }

  /** Checks the handshake's caller and keeps who they are on the socket. */
  private async accept(socket: Socket): Promise<void> {
    const auth: unknown = socket.handshake.auth;
    const token =
      typeof auth === "object" && auth !== null && "token" in auth ? auth.token : undefined;
    const { principal } = await this.auth.accept(token, socket.handshake.headers);
    if (principal.type !== "client" && principal.type !== "staff") throw errors.unauthenticated();
    await this.limit(`chat-connect:${principal.userId}`, SOCKET_CONNECTS_PER_MINUTE);
    const data: ChatSocketData = {
      token: String(token),
      userId: principal.userId,
      name: principal.name,
      side: principal.type,
      joined: [],
      typedAt: {},
    };
    this.states.set(socket, data);
  }

  private state(socket: Socket): ChatSocketData {
    const state = this.states.get(socket);
    if (!state) throw errors.unauthenticated();
    return state;
  }

  /** One event: the caller re-checked and limited, the body validated, the answer an ack. */
  private async handle(
    socket: Socket,
    body: unknown,
    act: (caller: SocketCaller, state: ChatSocketData, conversationId: string) => Promise<void>,
  ): Promise<ChatSocketAck> {
    try {
      const state = this.state(socket);
      const caller = await this.auth.check(state.token, true);
      await this.limit(`chat-socket:${state.userId}`, SOCKET_EVENTS_PER_MINUTE);
      const request = chatRoomRequest.safeParse(body);
      if (!request.success)
        throw errors.validation([{ path: "conversationId", message: "Name a conversation" }]);
      await act(caller, state, request.data.conversationId);
      return { ok: true };
    } catch (error) {
      if (endsSocket(error)) socket.disconnect(true);
      else if (!(error instanceof AppError)) {
        this.logger.warn("chat.socket.failed", {
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return refusal(error);
    }
  }

  private async limit(key: string, perMinute: number): Promise<void> {
    const hit = await this.limits.hit(key, MINUTE_MS);
    if (hit.count > perMinute) throw errors.rateLimited("Too many chat events; wait a moment");
  }

  private async forget(
    socket: Socket,
    state: ChatSocketData,
    conversationId: string,
  ): Promise<void> {
    await socket.leave(conversationRoom(conversationId, state.side));
    const at = state.joined.indexOf(conversationId);
    if (at >= 0) state.joined.splice(at, 1);
  }
}

function refusalMessage(error: unknown): string {
  const answer = refusal(error);
  return answer.ok ? "refused" : answer.error.message;
}
