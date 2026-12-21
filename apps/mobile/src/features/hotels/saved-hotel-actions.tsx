import type { SavedHotelView } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import { useSavedHotelRemoval } from "./use-saved-hotel-controls";

export interface SavedHotelActionsProps {
  readonly item: SavedHotelView;
  /** Opens the screen's note sheet for this entry. */
  readonly onEditNote: () => void;
}

/**
 * A saved hotel's note and remove buttons. Each spoken name carries the hotel, so a list of them stays
 * unambiguous (WCAG 2.4.4), and starts with the visible words (2.5.3).
 */
export function SavedHotelActions({ item, onEditNote }: SavedHotelActionsProps) {
  const { hotel } = item;
  const removal = useSavedHotelRemoval(item);
  const noteWords = item.note ? "Edit note" : "Add a note";
  return (
    <Row gap={2} align="center" wrap>
      <Button
        variant="secondary"
        size="sm"
        icon="edit"
        onPress={onEditNote}
        accessibilityLabel={`${noteWords} for ${hotel.name}`}
      >
        {noteWords}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        icon="x"
        loading={removal.removing}
        onPress={removal.remove}
        accessibilityLabel={`Remove ${hotel.name} from your saved hotels`}
      >
        Remove
      </Button>
    </Row>
  );
}
