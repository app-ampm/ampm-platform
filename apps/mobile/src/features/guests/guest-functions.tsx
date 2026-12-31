import type { GuestFunction, GuestInvited } from "@ampm/core";
import { Text } from "@ampm/ui";

import { askedWords } from "./guests.format";

export interface GuestFunctionsProps {
  readonly invitedTo: readonly GuestInvited[];
  /** Every function of the wedding, so that somebody asked to all of them says so. Left out over many weddings. */
  readonly functions?: readonly GuestFunction[] | undefined;
  /** For a phone's rows. */
  readonly isSmall?: boolean | undefined;
}

/**
 * The functions a guest is asked to, by their names; "All 4 functions" where that is every one.
 *
 *   <GuestFunctions invitedTo={guest.invitedTo} functions={options.functions} />
 */
export function GuestFunctions({ invitedTo, functions, isSmall = false }: GuestFunctionsProps) {
  if (invitedTo.length === 0) return <Text tone="muted">None yet</Text>;
  const isAll = functions && functions.length > 1 && invitedTo.length >= functions.length;
  return (
    <Text
      tone="muted"
      numberOfLines={2}
      className={isSmall ? "text-sm" : "text-md"}
      accessibilityLabel={askedWords(invitedTo)}
      testID="guest-functions"
    >
      {isAll ? `All ${functions.length} functions` : askedWords(invitedTo)}
    </Text>
  );
}
