import type { GuestFunction, GuestListItem } from "@ampm/core";
import type { PageLink } from "@ampm/ui";

import { guestRowSummary } from "./guests.format";
import { replyLook } from "./replies.format";
import type { PickedGuests } from "./use-guests-state";

/* What the guests' table and a phone's rows share: the guests, where a row leads, and picking several. */

/** While guests are being picked: which are, and what a press on one does. */
export interface GuestPicking {
  readonly picked: PickedGuests;
  readonly onToggle: (guestId: string) => void;
}

export interface GuestsListProps {
  readonly guests: readonly GuestListItem[];
  readonly linkTo: (guest: GuestListItem) => PageLink;
  readonly picking?: GuestPicking | undefined;
  /** The functions of the wedding shown; left out over many weddings. */
  readonly functions?: readonly GuestFunction[] | undefined;
  /** Whose wedding a guest is asked to, for a list over many of them. */
  readonly weddingOf?: ((projectId: string) => string | undefined) | undefined;
}

export const isPicked = ({ picked }: GuestPicking, guestId: string): boolean =>
  picked === "everyone" || picked.includes(guestId);

/**
 * A row's spoken name: the guest and where their reply stands, after what a press does to them while some are being
 * picked.
 */
export function guestRowLabel(
  guest: GuestListItem,
  { picking, weddingOf }: Pick<GuestsListProps, "picking" | "weddingOf">,
): string {
  const summary = guestRowSummary(guest, weddingOf?.(guest.projectId));
  const said = guest.invitedTo ? `${summary}. Reply: ${replyLook(guest.invitedTo).label}` : summary;
  if (!picking) return said;
  return `${isPicked(picking, guest.id) ? "Picked" : "Pick"}. ${said}`;
}
