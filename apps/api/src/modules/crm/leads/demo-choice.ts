import type { AddressHolder } from "../../../identity/address-holders.service.js";
import type { DemoAddresses } from "../accounts/demo-accounts.repository.js";

/** Who already signs in with the addresses somebody confirmed. */
export interface Taken {
  /** The logins the mobile opens; null when they gave none. */
  readonly phone: readonly AddressHolder[] | null;
  /** The logins the email opens; null when they gave none. */
  readonly email: readonly AddressHolder[] | null;
}

/** What to open for them. */
export type DemoChoice =
  | { readonly kind: "client"; readonly userId: string }
  | { readonly kind: "theirs"; readonly demoUserId: string }
  | { readonly kind: "new"; readonly addresses: DemoAddresses };

/** Whom an address signs in: a client before a demo, and nobody when that isn't one login. */
function holderOf(holders: readonly AddressHolder[]): AddressHolder | null {
  const clients = holders.filter(({ userType }) => userType === "client");
  const [only, another] = clients.length > 0 ? clients : holders;
  return another === undefined ? (only ?? null) : null;
}

/**
 * Which demo the right code opens (D-442). One code went to both addresses, so with two of them it proves one and never
 * says which. Only when every address opens the same thing are they let into it: the client they are, or the demo they
 * already have. Otherwise a demo of its own opens, signed in to with what nobody else uses, and that somebody else has
 * the other address is told to no one.
 *
 * @example
 * chooseDemo({ phone: "+447911123456", email: null }, { phone: [], email: null });
 * // { kind: "new", addresses: { phone: "+447911123456", email: null } }
 */
export function chooseDemo(given: DemoAddresses, taken: Taken): DemoChoice {
  const lists = [taken.phone, taken.email].filter((holders) => holders !== null);
  const holders = lists.map(holderOf);
  const [first] = holders;
  if (first && holders.every((holder) => holder?.id === first.id)) {
    return first.userType === "client"
      ? { kind: "client", userId: first.id }
      : { kind: "theirs", demoUserId: first.id };
  }
  const isFree = (list: readonly AddressHolder[] | null) => list?.length === 0;
  return {
    kind: "new",
    addresses: {
      phone: isFree(taken.phone) ? given.phone : null,
      email: isFree(taken.email) ? given.email : null,
    },
  };
}
