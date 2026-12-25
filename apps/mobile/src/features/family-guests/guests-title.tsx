import { ScreenHeader } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { AskRsvpTeam } from "./ask-rsvp-team";
import { guestsHeadline } from "./family-guests.format";
import { useShownGuests } from "./use-shown-guests";

/**
 * Over a family's guests: how many come, with the way to ask about them beside it at a desk (Portal-Guests).
 *
 *   <GuestsTitle projectId={wedding.id} />
 */
export function GuestsTitle({ projectId }: { readonly projectId: string }) {
  const { isWide } = useWindowClass();
  const { numbers, isShown } = useShownGuests(projectId);
  return (
    <ScreenHeader
      size="display"
      title={guestsHeadline(numbers?.people)}
      actions={isWide && isShown ? <AskRsvpTeam projectId={projectId} /> : undefined}
    />
  );
}
