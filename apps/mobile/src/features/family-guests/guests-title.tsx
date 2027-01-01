import { ScreenHeader } from "@ampm/ui";

import { guestsHeadline, invitedLine } from "./family-guests.format";
import { useShownGuests } from "./use-shown-guests";

/**
 * Over a family's guests: how many come, and of how many who are invited (AGuestList).
 *
 *   <GuestsTitle projectId={wedding.id} />
 */
export function GuestsTitle({ projectId }: { readonly projectId: string }) {
  const { numbers, isShown } = useShownGuests(projectId);
  return (
    <ScreenHeader
      size="display"
      title={guestsHeadline(numbers?.people)}
      subtitle={numbers && isShown ? invitedLine(numbers.people) : undefined}
    />
  );
}
