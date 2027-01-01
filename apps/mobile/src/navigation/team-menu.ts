import type { StaffAccessSource } from "@ampm/api-client";
import type { Href } from "expo-router";

import { weddingHere, type WeddingHere } from "@/features/weddings/wedding-here";

import { closestRoute } from "./routes";
import { ADMIN_CONSOLE } from "./staff-area-list";
import { hasAdminConsole } from "./staff-areas";
import type { PlacePage, StaffPlace } from "./staff-place-list";
import { phonePlacesFor, placeHere, placeHref, staffPlacesFor } from "./staff-places";
import type { WindowClass } from "./use-window-class";

/*
 * The two steps of the team's new menu (docs/planning/team-dashboard-plan.md §3): the places, then the pages of the
 * one that is open. Pure: which pages stand where, by the person, the path and the window.
 */

/**
 * How the pages of the open place show: in a list beside the places, in a row over the page, or not at all (a
 * place with one page, a record on a narrow window, the settings of whoever has a page listing them).
 */
export type PagesShape = "list" | "row" | "none";

export interface TeamMenu {
  readonly places: readonly StaffPlace[];
  /** The place the path is in, if it is one of theirs. */
  readonly place: StaffPlace | undefined;
  /** The address of the open page: the list's, on a record under it. */
  readonly page: string;
  readonly shape: PagesShape;
  /** The pages that show, in that shape. */
  readonly pages: readonly PlacePage[];
  /** The wedding the path is in, if it is in one: its own pages take the place of these, in the same shape. */
  readonly wedding: WeddingHere | null;
  /** Whether the menu itself lists this page, so the page needs no way back to a list of its own. */
  readonly isListed: boolean;
}

/** Pages with a list of their own beside the open record from 1024, where a second one would leave no room. */
const WITH_THEIR_OWN_LIST: ReadonlySet<string> = new Set(["/enquiries", "/chat"]);

export interface MenuWindow {
  readonly window: WindowClass;
  /** Whether the person has put the list away for the room it takes; its pages are in a row meanwhile. */
  readonly isListHidden: boolean;
}

/** Whether the settings of this person are chosen on a page of their own: on a phone, and for the many of an admin. */
function areChosenOnAPage(me: StaffAccessSource, place: StaffPlace, window: WindowClass): boolean {
  if (place.key !== "settings" || window.hasPageList) return false;
  return !window.isWide || hasAdminConsole(me);
}

/** The pages for the row: none that has a tab of its own on a phone, or a button on the place's first page. */
function pagesForRow(me: StaffAccessSource, place: StaffPlace, { isWide }: WindowClass) {
  const tabs = isWide ? [] : phonePlacesFor(me).tabs.map(({ href }) => href);
  return place.pages.filter(
    (page, index) => page.isAction !== true && (index === 0 || !tabs.includes(page.href)),
  );
}

interface Shown {
  readonly shape: PagesShape;
  readonly pages: readonly PlacePage[];
}

const NOT_SHOWN: Shown = { shape: "none", pages: [] };

/** What shows of a place's pages on this path. */
function shownPages(
  me: StaffAccessSource,
  place: StaffPlace,
  { pathname, page }: { readonly pathname: string; readonly page: string },
  { window, isListHidden }: MenuWindow,
): Shown {
  const hasOwnList = WITH_THEIR_OWN_LIST.has(page);
  const isListOut = window.hasPageList && !isListHidden && !hasOwnList;
  if (isListOut) return place.pages.length > 1 ? { shape: "list", pages: place.pages } : NOT_SHOWN;
  // Put away, the list is a row wherever it would have stood, a record included: the row has the way to bring it back.
  const isListAway = window.hasPageList && !hasOwnList && place.pages.length > 1;
  if (isListAway) return { shape: "row", pages: place.pages };
  // A record has the window to itself, but for one that opens beside its own list.
  const isOnPage = pathname === page || (hasOwnList && window.isDesktop);
  if (!isOnPage || areChosenOnAPage(me, place, window)) return NOT_SHOWN;
  const pages = pagesForRow(me, place, window);
  const isAmongThem = pages.length > 1 && pages.some(({ href }) => href === page);
  return isAmongThem ? { shape: "row", pages } : NOT_SHOWN;
}

/**
 * How a wedding's own pages show. Where the list has no room they are in a row over each of them and over what is
 * under them, but not over the form; a phone has the row over the pages alone, and tiles on the first.
 */
function shapeInWedding(
  { section, on }: WeddingHere,
  { window, isListHidden }: MenuWindow,
): PagesShape {
  if (window.hasPageList) return isListHidden ? "row" : "list";
  if (window.isWide) return on === "form" ? "none" : "row";
  return on === "page" && section !== "overview" ? "row" : "none";
}

/**
 * For a page whose place this person's roles leave out: the place they came to it from, so that the menu always says
 * where they are. Sales reads what clients saved from Clients, and has no Hotels.
 */
function nearestPlace(places: readonly StaffPlace[], pathname: string): StaffPlace | undefined {
  const nearest = closestRoute(
    pathname,
    places.flatMap(({ pages }) => pages.map(({ href }) => href)),
  );
  return places.find(({ pages }) => pages.some(({ href }) => href === nearest));
}

/**
 * The team's menu on this path, for this person and window.
 *
 *   const { places, place, pages, shape } = teamMenuAt(me, "/leads/accounts", { window, isListHidden: false });
 *   // shape "list" from 1280 wide, "row" below it
 */
export function teamMenuAt(me: StaffAccessSource, pathname: string, at: MenuWindow): TeamMenu {
  const places = staffPlacesFor(me);
  const here = placeHere(pathname);
  const place = places.find(({ key }) => key === here?.place) ?? nearestPlace(places, pathname);
  const page = here?.page ?? "";
  const wedding = place?.key === "weddings" ? weddingHere(pathname) : null;
  if (place && wedding) {
    const shape = shapeInWedding(wedding, at);
    // The row has no way back to all the weddings, as the list has.
    const isListed = shape === "list" && wedding.on === "page";
    return { places, place, page, shape, pages: place.pages, wedding, isListed };
  }
  const shown = place ? shownPages(me, place, { pathname, page }, at) : NOT_SHOWN;
  // A place with one page is listed by its own name, down the left.
  const isAlone = at.window.isWide && place?.pages.length === 1;
  const isListed = shown.shape !== "none" || isAlone;
  return { places, place, page, ...shown, wedding: null, isListed };
}

/** Where a place's icon goes: its first page, or the page that lists the settings where the menu does not. */
export function placeLink(me: StaffAccessSource, place: StaffPlace, window: WindowClass): Href {
  return areChosenOnAPage(me, place, window) ? ADMIN_CONSOLE : placeHref(place);
}
