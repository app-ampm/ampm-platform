import type { Actor } from "./matrix";
import type { PrincipalType } from "./roles";

/**
 * A principal that may be one of a record's people.
 *
 * @example
 * const requesters: readonly ActorPrincipal[] = ["client", "guest", "demo"];
 */
export type ActorPrincipal = Exclude<PrincipalType, "system">;

/**
 * One record's statuses as §7 moves them.
 *
 * @example
 * STATUS_MACHINES["incident"]?.sets["open state"]; // ["open", "assigned", "in_progress"]
 */
export interface StatusMachine {
  /** The §7 heading the machine's rows sit under; two machines may share one. */
  readonly heading: string;
  /** The `status` enumeration of the table (data-model.md). */
  readonly statuses: readonly string[];
  /** Named subsets, by the words after "any" or the whole cell ("derived"). */
  readonly sets: Readonly<Record<string, readonly string[]>>;
  /** A parenthesised qualifier → the record kind a row is limited to (`client_requests.request_type`). */
  readonly kinds: Readonly<Record<string, string>>;
  /** A From-cell prefix that selects this machine under a shared heading ("readiness:"). */
  readonly prefix: string | null;
  /**
   * Outcomes a plain "any" does not reach. The record leaves them only by a row that names them
   * ("closed → closure", SA only), so "any → on_hold" cannot reopen a closed wedding (AC-15.7).
   */
  readonly terminal: readonly string[];
  /**
   * Who each of the record's people §7 names may be ("The requester" of a client request is a
   * client, guest or demo principal, §6 line 374); the generator stops on a person not bound here.
   */
  readonly actors: Readonly<Partial<Record<Actor, readonly ActorPrincipal[]>>>;
}

/** What a machine without named sets, kinds or people says of them. */
export const PLAIN = { sets: {}, kinds: {}, prefix: null, actors: {} } as const;
