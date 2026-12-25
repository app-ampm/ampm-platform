import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { NavRail, PageList, Text } from "@ampm/ui";

import { WeddingPageList } from "@/areas/wedding-menu";

import type { PlacePage } from "./staff-place-list";
import { StaffRailPerson } from "./staff-rail-person";
import type { TeamLook } from "./team-look";
import { placeLink, type TeamMenu } from "./team-menu";
import { useAreaNavigation } from "./use-area-navigation";
import { useTeamWaiting, type TeamWaiting } from "./use-team-waiting";

/** A place's pages, as the list and the row take them. */
export function pageItems(pages: readonly PlacePage[], waiting: TeamWaiting) {
  return pages.map((page) => ({ ...page, key: page.href, ...waiting.on(page) }));
}

/** What pressing a page of the list or the row does, by its key, which is its address. */
export function useOpenPage(pages: readonly PlacePage[]): (key: string) => void {
  const { open } = useAreaNavigation();
  return (key) => {
    const page = pages.find(({ href }) => href === key);
    if (page) open(page.href);
  };
}

interface TeamNavProps {
  readonly look: TeamLook;
  readonly menu: TeamMenu;
}

/** The places down the left: each icon with its name, Settings and the person at the foot. */
function Places({ look, menu, waiting }: TeamNavProps & { readonly waiting: TeamWaiting }) {
  const { me, window } = look;
  const { open, link } = useAreaNavigation();
  return (
    <NavRail
      collapsed
      tone="surface"
      items={menu.places.map((place) => ({
        key: place.key,
        label: place.label,
        icon: place.icon,
        href: placeLink(me, place, window),
        isAtFoot: place.key === "settings",
        ...waiting.in(place),
      }))}
      activeKey={menu.place?.key ?? ""}
      onSelect={(key) => {
        const place = menu.places.find((each) => each.key === key);
        if (place) open(placeLink(me, place, window));
      }}
      header={
        <Text variant="wordmark" className="text-lg">
          AMPM
        </Text>
      }
      footer={<StaffRailPerson me={me} collapsed account={link("/account")} />}
      className="flex-1"
      testID="team-places"
    />
  );
}

/** The pages of the open place beside the places, or those of the wedding that is open. */
function Pages({ look, menu, waiting }: TeamNavProps & { readonly waiting: TeamWaiting }) {
  const openPage = useOpenPage(menu.pages);
  const hide = () => look.setListHidden(true);
  const ofThePlace = (
    <PageList
      place={menu.place?.label ?? ""}
      pages={pageItems(menu.pages, waiting)}
      activeKey={menu.page}
      onSelect={openPage}
      onHide={hide}
      className="flex-1"
      testID="team-pages"
    />
  );
  if (!menu.wedding) return ofThePlace;
  return (
    <WeddingPageList here={menu.wedding} onHide={hide}>
      {ofThePlace}
    </WeddingPageList>
  );
}

/**
 * The team's menu on windows 768 and wider: the places down the left, and beside them, from 1280, the pages of the
 * one that is open, or of the wedding that is. Narrower, and on a page with a list of its own, those pages are in a row on top instead
 * (`PagesFrame`), so every page is a press or two away at any width. It runs the window's height, clear of the
 * status bar, the home indicator and a landscape notch.
 *
 *   <TeamNav look={look} menu={teamMenuAt(look.me, pathname, look)} />
 */
export function TeamNav({ look, menu }: TeamNavProps) {
  const { top, bottom, left } = useSafeAreaInsets();
  const waiting = useTeamWaiting(look.me);
  const clear = { paddingTop: top, paddingBottom: bottom };
  return (
    <View className="flex-1 flex-row">
      <View className="on-night bg-surface" style={{ ...clear, paddingLeft: left }}>
        <Places look={look} menu={menu} waiting={waiting} />
      </View>
      {menu.shape === "list" ? (
        // As wide as the list, which a browser may still be fetching with the wedding's page.
        <View className="on-paper w-pages bg-surface" style={clear}>
          <Pages look={look} menu={menu} waiting={waiting} />
        </View>
      ) : null}
    </View>
  );
}
