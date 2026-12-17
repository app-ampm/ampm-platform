import type { ChatSide } from "@ampm/core";

/*
 * The Socket.IO rooms of live chat (D-221). A conversation has one room per side, so each side gets a
 * message as it sees it (`mine` differs); a user has their own room for list changes, and a client
 * account one its client logins share. Only the gateway joins sockets to these rooms, after the checks.
 */

/** Those following one conversation from one side. */
export function conversationRoom(conversationId: string, side: ChatSide): string {
  return `conversation:${conversationId}:${side}`;
}

/** Every socket of one user, for the changes of conversations they reach. */
export function userRoom(userId: string): string {
  return `user:${userId}`;
}

/** Every client login of one account. */
export function accountRoom(accountId: string): string {
  return `account:${accountId}`;
}
