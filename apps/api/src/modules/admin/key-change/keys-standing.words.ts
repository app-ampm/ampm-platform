import type { KeysStanding, OlderKey } from "./seal-again.js";

const count = (number: number, one: string, many: string) =>
  `${number} ${number === 1 ? one : many}`;

/** What hangs on an older key: "3 recovery codes and 1 guest link". */
function hanging({ recoveryCodes, guestLinks }: OlderKey): string {
  const codes = recoveryCodes > 0 ? [count(recoveryCodes, "recovery code", "recovery codes")] : [];
  const links = guestLinks > 0 ? [count(guestLinks, "guest link", "guest links")] : [];
  return [...codes, ...links].join(" and ");
}

function olderKey(key: OlderKey): string {
  const left = hanging(key);
  if (!key.isAtHand)
    return `Key ${key.number} is gone, and with it ${left}, which open nothing now.`;
  if (left === "") {
    return `Nothing hangs on key ${key.number} any more. Take it out once no backup is older than the change.`;
  }
  return `Key ${key.number} is still needed, for ${left}. Leave it in the settings.`;
}

/**
 * Where the keys stand, for whoever changed one on the server. It names numbers alone, never a key or a person.
 *
 * @example
 * process.stdout.write(keysStandingWords(await new SealAgain(rows, keys).run()));
 */
export function keysStandingWords(standing: KeysStanding): string {
  const { keyInUse, authenticators, providerKeys, unreadable, olderKeys } = standing;
  const sealed = [
    count(authenticators, "authenticator", "authenticators"),
    count(providerKeys, "provider's keys", "providers' keys"),
  ].join(" and ");
  const lost = `${count(unreadable, "sealed value", "sealed values")} can't be opened with the keys at hand: is an older key missing?`;
  return [
    `Key ${keyInUse} is in use.`,
    `Sealed again with it just now: ${sealed}.`,
    ...olderKeys.map(olderKey),
    ...(unreadable > 0 ? [lost] : []),
    "",
  ].join("\n");
}
