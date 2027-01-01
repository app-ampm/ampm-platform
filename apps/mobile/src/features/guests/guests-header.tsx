import { useMe } from "@ampm/api-client";
import type { GuestCounts } from "@ampm/core";
import { Button, ScreenHeader } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { guestImportHref } from "./guest-import.format";
import { GuestPartHeader } from "./guest-part-header";
import { listStanding, newHouseholdHref } from "./guests.format";
import { useGuestPermissions } from "./use-guest-permissions";
import type { GuestWeddings } from "./use-guest-weddings";
import type { GuestsState } from "./use-guests-state";

const TITLE = "Guests and RSVP";

export interface GuestsHeaderProps {
  readonly state: GuestsState;
  readonly weddings: GuestWeddings;
  readonly counts: GuestCounts | undefined;
}

/** A household to add and, on a computer, a family's file to bring in: the menu has that on a phone. */
function AddButtons({ projectId }: { readonly projectId: string | null }) {
  const link = usePageLink();
  const { isWide } = useWindowClass();
  return (
    <>
      {isWide ? (
        <Button variant="secondary" {...link(guestImportHref(projectId))} testID="guests-import">
          Import guests
        </Button>
      ) : null}
      <Button {...link(newHouseholdHref(projectId))} testID="guests-add">
        Add a household
      </Button>
    </>
  );
}

/**
 * The guests' header (AGuests): whose wedding, how many guests there are and in how many households, and the way to add
 * a household or bring in a family's file.
 *
 *   <GuestsHeader state={state} weddings={weddings} counts={counts} />
 */
export function GuestsHeader({ state, weddings, counts }: GuestsHeaderProps) {
  const { canOpen, canCreate } = useGuestPermissions();
  const isMeKnown = useMe().data !== undefined;
  if (isMeKnown && !canOpen) return <ScreenHeader title={TITLE} />;
  return (
    <GuestPartHeader
      title={TITLE}
      weddings={weddings}
      projectId={state.projectId}
      standing={state.projectId === undefined ? undefined : listStanding(counts)}
      onWedding={state.setWedding}
      canShowEvery
      actions={canCreate ? <AddButtons projectId={state.projectId ?? null} /> : undefined}
    />
  );
}
