import { WEDDINGS_FEATURE } from "./features";

/*
 * The guest list's switch, apart from the weddings' (`features.ts`): that one is in the first file every visitor
 * downloads (D-351), and nobody needs this one before they are signed in.
 */

/**
 * The feature switch that opens the guest list (phase 3, D-353), inside the wedding workspace: it does nothing while
 * weddings are off. It has a name of its own so AMPM can plan weddings while the guests are still being built.
 */
export const GUESTS_FEATURE = "guests";

/**
 * Whether the guest list is open: its own switch and the weddings', both.
 *
 * @example
 * isGuestListOn({ guests: true }); // false: weddings are off
 */
export function isGuestListOn(flags: Readonly<Record<string, boolean>>): boolean {
  return flags[WEDDINGS_FEATURE] === true && flags[GUESTS_FEATURE] === true;
}
