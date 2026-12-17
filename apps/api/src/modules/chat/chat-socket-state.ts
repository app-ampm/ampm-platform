import { AppError, type ChatSide, type ChatSocketAck } from "@ampm/core";

/** What the gateway keeps for a socket once its caller is checked (in its own map, by socket). */
export interface ChatSocketData {
  readonly token: string;
  readonly userId: string;
  readonly name: string;
  readonly side: ChatSide;
  /** The conversations it follows, each joined after the read check. */
  readonly joined: string[];
  /** When it last told each conversation it was typing (ms), for the throttle. */
  readonly typedAt: Record<string, number>;
}

/** Events one user's sockets may send in a minute (joins, leaves, typing), across instances. */
export const SOCKET_EVENTS_PER_MINUTE = 120;
/** Connections one user may open in a minute (an app reconnecting in a loop is cut off). */
export const SOCKET_CONNECTS_PER_MINUTE = 30;
/** A typing notice per conversation at most this often; the rest are dropped quietly. */
export const TYPING_EVERY_MS = 2_000;
/** How often the gateway re-checks every socket's session and reach. */
export const SWEEP_EVERY_MS = 60_000;

/** A refusal as the socket's answer, in the REST error codes; anything unexpected is `internal`. */
export function refusal(error: unknown): ChatSocketAck {
  if (error instanceof AppError)
    return { ok: false, error: { code: error.code, message: error.message } };
  return { ok: false, error: { code: "internal", message: "Something went wrong" } };
}

/** Whether the refusal ends the socket: its caller is no longer signed in. */
export function endsSocket(error: unknown): boolean {
  return error instanceof AppError && error.code === "unauthenticated";
}
