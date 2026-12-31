import type { ReactNode } from "react";

import { useMe, useSavedHotels } from "@ampm/api-client";
import { HOTEL_COMPARE_MIN } from "@ampm/core";
import { Button, Screen, ScreenHeader, Stack, type PageLink } from "@ampm/ui";

import { DiscoveryTabs, useHasDiscoveryTabs } from "@/navigation/discovery-tabs";
import { useAreaNavigation } from "@/navigation/use-area-navigation";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { canBrowseHotels } from "../portal/portal.format";
import { SavedHotelList } from "./saved-hotel-list";
import { SavedHotelNoteSheet } from "./saved-hotel-note-sheet";
import { savedLine, useSavedNoteEditor } from "./use-saved-hotel-controls";
import { useSavedPicks, type SavedPicks } from "./use-saved-picks";

export interface SavedHotelsScreenProps {
  /** The app's tab bar; the route supplies it and the screen only gives it room. */
  readonly tabBar?: ReactNode;
}

/**
 * The hotels the client kept (Module C, CP-06, ASaved): each opens its page, and is annotated or removed here. Up to four
 * are picked to stand side by side, all of them at the start; only where the account can still browse and has two saved.
 */
export function SavedHotelsScreen({ tabBar }: SavedHotelsScreenProps) {
  const link = usePageLink();
  const area = useAreaNavigation();
  const saved = useSavedHotels();
  const canBrowse = useCanBrowseHotels();
  const picks = useSavedPicks(saved.items);
  const notes = useSavedNoteEditor();
  const canCompare = canBrowse && saved.items.length >= HOTEL_COMPARE_MIN;
  // Back to the search when it is already under this screen, instead of piling a second one on.
  const browse = canBrowse ? area.link("/hotels") : undefined;
  return (
    <Screen
      tabBar={tabBar}
      width="wide"
      header={
        <SavedHeader
          line={savedLine(saved.items, saved.hasMore, canCompare)}
          picks={canCompare ? picks : undefined}
          browse={saved.items.length > 0 ? browse : undefined}
        />
      }
    >
      <SavedHotelList
        saved={saved}
        picks={canCompare ? picks : undefined}
        linkTo={(id) => link({ pathname: "/hotels/[id]", params: { id } })}
        onEditNote={notes.start}
        browse={browse}
      />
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
  /** "Three hotels, in Udaipur. Compare up to four."; absent while the list is loading or empty. */
  readonly line: string | undefined;
  readonly picks: SavedPicks | undefined;
  readonly browse: PageLink | undefined;
}

/** The title with the two things to do: see the picked hotels side by side, and find more. */
function SavedHeader({ line, picks, browse }: SavedHeaderProps) {
  const back = useBackTo("/hotels");
  const { isWide } = useWindowClass();
  const hasTabs = useHasDiscoveryTabs();
  const compare = picks ? (
    <Button
      size={isWide ? "md" : "lg"}
      className={isWide ? "" : "grow"}
      disabled={!picks.canOpen}
      onPress={picks.open}
      testID="saved-compare"
    >
      {picks.label}
    </Button>
  ) : null;
  const more =
    isWide && browse ? (
      <Button variant="secondary" {...browse}>
        Find more hotels
      </Button>
    ) : null;
  return (
    <Stack gap={5}>
      <DiscoveryTabs current="saved" />
      <ScreenHeader
        size="hero"
        title="Saved hotels"
        subtitle={line}
        onBack={isWide || hasTabs ? undefined : back}
        actions={
          compare || more ? (
            <>
              {compare}
              {more}
            </>
          ) : undefined
        }
      />
    </Stack>
  );
}
