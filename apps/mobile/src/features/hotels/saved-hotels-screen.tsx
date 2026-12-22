import type { ReactNode } from "react";

import { useMe, useSavedHotels } from "@ampm/api-client";
import { HOTEL_COMPARE_MIN } from "@ampm/core";
import { Button, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { DiscoveryTabs, useHasDiscoveryTabs } from "@/navigation/discovery-tabs";
import { useAreaNavigation } from "@/navigation/use-area-navigation";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { canBrowseHotels } from "../portal/portal.format";
import { useHotelPagePermissions } from "./hotel-actions";
import {
  CompareBar,
  useHotelCompareSelection,
  type HotelCompareSelection,
} from "./hotel-compare-select";
import { hotelCountLabel } from "./hotels.format";
import { SavedHotelList } from "./saved-hotel-list";
import { SavedHotelNoteSheet } from "./saved-hotel-note-sheet";
import { useSavedNoteEditor } from "./use-saved-hotel-controls";
import { useWeddingFacts } from "./use-wedding-facts";

export interface SavedHotelsScreenProps {
  /** The app's tab bar; the route supplies it and the screen only gives it room. */
  readonly tabBar?: ReactNode;
}

/**
 * The hotels the client kept (Module C, CP-06), on the search's paper cards: each opens its page, and is
 * annotated or removed here. "Compare" turns the list into a pick of 2 to 4 that opens them side by side;
 * it shows only when the account can still browse and has at least two saved.
 */
export function SavedHotelsScreen({ tabBar }: SavedHotelsScreenProps) {
  const link = usePageLink();
  const area = useAreaNavigation();
  const saved = useSavedHotels();
  const canBrowse = useCanBrowseHotels();
  const { canRequest } = useHotelPagePermissions();
  const { guests } = useWeddingFacts(canRequest);
  const compare = useHotelCompareSelection();
  const notes = useSavedNoteEditor();
  return (
    <Screen
      tabBar={tabBar}
      width="split"
      header={
        <SavedHeader
          compare={compare}
          canCompare={canBrowse && saved.items.length >= HOTEL_COMPARE_MIN}
          count={
            saved.items.length > 0 ? hotelCountLabel(saved.items.length, saved.hasMore) : undefined
          }
        />
      }
    >
      <SavedHotelList
        saved={saved}
        compare={compare}
        guests={guests}
        linkTo={(id) => link({ pathname: "/hotels/[id]", params: { id } })}
        onEditNote={notes.start}
        // Back to the search when it is already under this screen, instead of piling a second one on.
        browse={canBrowse ? area.link("/hotels") : undefined}
      />
      {compare.comparing ? (
        <CompareBar count={compare.selected.length} onCompare={compare.open} />
      ) : null}
      <SavedHotelNoteSheet entries={saved.items} editor={notes} />
    </Screen>
  );
}

/** Whether the account may still search (a lapsed one keeps its saved names only); false while /me loads. */
function useCanBrowseHotels(): boolean {
  const me = useMe();
  return me.data ? canBrowseHotels(me.data) : false;
}

interface SavedHeaderProps {
  readonly compare: HotelCompareSelection;
  readonly canCompare: boolean;
  /** "3 hotels"; absent while the list is loading or empty. */
  readonly count: string | undefined;
}

/** The title and its Compare button, which enters or leaves the pick of 2 to 4. */
function SavedHeader({ compare, canCompare, count }: SavedHeaderProps) {
  const back = useBackTo("/hotels");
  const { isWide } = useWindowClass();
  const hasTabs = useHasDiscoveryTabs();
  const { comparing } = compare;
  return (
    <Stack gap={5}>
      <DiscoveryTabs current="saved" />
      <ScreenHeader
        size="display"
        titleClassName="text-3xl md:text-5xl lg:text-5.5xl"
        title="Saved hotels"
        subtitle={count}
        onBack={isWide || hasTabs ? undefined : back}
        trailing={
          canCompare ? (
            <Button
              variant="night"
              size={isWide ? "md" : "sm"}
              icon={comparing ? "x" : "columns"}
              onPress={comparing ? compare.exit : compare.start}
            >
              {comparing ? "Cancel" : "Compare"}
            </Button>
          ) : undefined
        }
      />
    </Stack>
  );
}
