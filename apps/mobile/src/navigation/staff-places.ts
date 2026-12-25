import { staffAccessFor, type StaffAccessSource } from "@ampm/api-client";
import type { IconName } from "@ampm/ui";

import { closestRoute } from "./routes";
import { ADMIN_CONSOLE } from "./staff-area-list";
import { staffPagesFor, staffPagesThereAre } from "./staff-areas";
import {
  STAFF_PLACES,
  type PlacePage,
  type StaffPlace,
  type StaffPlaceKey,
} from "./staff-place-list";

const REPORTS: PlacePage["href"] = "/finance/reports";

/** A role that opens nothing of Money but its reports has them under their own name. */
function named(place: StaffPlace): StaffPlace {
  const [first, ...others] = place.pages;
  const isReportsAlone = place.key === "money" && first?.href === REPORTS && others.length === 0;
  return isReportsAlone ? { ...place, label: "Reports" } : place;
}

/** The pages of a place among these, with the one that gathers them where there are several to gather. */
function pagesAmong(place: StaffPlace, pages: ReadonlySet<string>): readonly PlacePage[] {
  const theirs = place.pages.filter(({ href }) => pages.has(href));
  if (theirs.length < 2) return theirs;
  return place.pages.filter((page) => page.gathersOthers === true || theirs.includes(page));
}

/** The places with the pages among these, and none that would be empty. */
function placesWith(pages: ReadonlySet<string>): StaffPlace[] {
  return STAFF_PLACES.map((place) => ({ ...place, pages: pagesAmong(place, pages) }))
    .filter((place) => place.pages.length > 0)
    .map(named);
}

/**
 * The places of a staff member's menu, each with the pages their roles open: the same pages as
 * `staffAreasFor`, in fewer places, and the Inbox's one list of them all. Nothing for anyone else.
 *
 *   staffPlacesFor(me).map(({ label }) => label); // ["Home", "Inbox", "Clients", "Settings"]
 */
export function staffPlacesFor(me: StaffAccessSource): StaffPlace[] {
  return placesWith(staffPagesFor(me));
}

/** The places a staff member's roles leave out whole, which the phone's Menu names. */
export function otherStaffPlaces(me: StaffAccessSource): StaffPlace[] {
  const mine = new Set(staffPlacesFor(me).map(({ key }) => key));
  return placesWith(staffPagesThereAre(me)).filter(({ key }) => !mine.has(key));
}

/** Where pressing a place goes: the first of its pages this person has. */
export function placeHref({ pages }: StaffPlace): PlacePage["href"] {
  return pages[0]?.href ?? "/home";
}

const TASKS: PlacePage["href"] = "/tasks";

/** A tab of the phone's bar: a place, or Tasks for whoever works on their own weddings. */
export interface PhoneTab {
  readonly key: StaffPlaceKey | "tasks";
  readonly label: string;
  readonly icon: IconName;
  readonly href: PlacePage["href"];
  /** The pages behind it: Tasks alone, or the place's. */
  readonly pages: readonly PlacePage[];
}

const TASKS_TAB: PhoneTab = {
  key: "tasks",
  label: "Tasks",
  icon: "list-checks",
  href: TASKS,
  pages: [{ label: "Tasks", href: TASKS }],
};

/** The phone's bar holds five: these many, then Menu. */
const PHONE_TABS = 4;

const READ_WEDDINGS = "projects.wedding_projects.read";
const KEEPS_VENDORS = "vendors.vendor_profiles_client_fields.update";
const KEEPS_GUESTS = "guests.family_groups_guests_standard.delete";
const ADDS_LEADS = "crm.leads.create";

/** Whether someone's work is the weddings they are on, and their tasks: they open those weddings and no others. */
export function isOnOwnWeddings(me: StaffAccessSource): boolean {
  return staffPagesFor(me).has("/weddings") && !staffAccessFor(me).can(READ_WEDDINGS);
}

/**
 * What a person's tabs are taken from, the most needed first. Whoever works only on their own weddings
 * has those and their tasks beside Home, and the vendors or the guests if they keep them. Anyone else has the inbox, the
 * desk that is theirs (the clients they bring in, else the hotels, else the money), then the weddings.
 */
function tabOrder(me: StaffAccessSource): readonly PhoneTab["key"][] {
  const access = staffAccessFor(me);
  if (isOnOwnWeddings(me)) {
    const vendors = access.can(KEEPS_VENDORS) ? (["vendors"] as const) : [];
    const guests = access.holds(KEEPS_GUESTS) ? (["guests"] as const) : [];
    const kept = [...guests, ...vendors];
    return ["home", "weddings", ...kept, "tasks", "inbox", "clients", "hotels", "money"];
  }
  const desks = access.holds(ADDS_LEADS)
    ? (["clients", "hotels", "money"] as const)
    : (["hotels", "money", "clients"] as const);
  return ["home", "inbox", ...desks];
}

/** The tabs of the places this person has, in that order; Weddings takes the fourth when it is there. */
function pickTabs(me: StaffAccessSource, tabs: ReadonlyMap<string, PhoneTab>): PhoneTab[] {
  const theirs = tabOrder(me)
    .map((key) => tabs.get(key))
    .filter((tab) => tab !== undefined);
  const weddings = tabs.get("weddings");
  if (!weddings || theirs.includes(weddings)) return theirs.slice(0, PHONE_TABS);
  return [...theirs.slice(0, PHONE_TABS - 1), weddings];
}

/**
 * How a phone shares out the places: up to four tabs by the person's own work, and the rest in Menu, which
 * always holds Settings.
 */
export function phonePlacesFor(me: StaffAccessSource): {
  readonly tabs: readonly PhoneTab[];
  readonly inMenu: readonly StaffPlace[];
} {
  const places = staffPlacesFor(me);
  const all = new Map<string, PhoneTab>(
    places.map((place) => [place.key, { ...place, href: placeHref(place) }]),
  );
  if (staffPagesFor(me).has(TASKS)) all.set("tasks", TASKS_TAB);
  const tabs = pickTabs(me, all);
  const isTab = new Set<string>(tabs.map(({ key }) => key));
  return { tabs, inMenu: places.filter(({ key }) => !isTab.has(key)) };
}

/** Every page with its place; Settings also answers for the phone's list of its pages. */
const PLACE_OF_ROUTE: ReadonlyMap<string, StaffPlaceKey> = new Map<string, StaffPlaceKey>([
  ...STAFF_PLACES.flatMap(({ key, pages }) => pages.map(({ href }) => [href, key] as const)),
  [ADMIN_CONSOLE, "settings"],
]);

/** Where a path is in the menu. */
export interface PlaceHere {
  readonly place: StaffPlaceKey;
  /** The page's address in the menu, for the record under it too: "/leads/accounts" on "/leads/accounts/7". */
  readonly page: string;
}

/** The place and the page a path is on, whoever is looking: "/leads/funnel" is in Clients. */
export function placeHere(pathname: string): PlaceHere | null {
  const page = closestRoute(pathname, [...PLACE_OF_ROUTE.keys()]);
  const place = page === null ? undefined : PLACE_OF_ROUTE.get(page);
  return page !== null && place ? { place, page } : null;
}

/** The tab that is open on this path; Menu for a place that has none. */
export function activePhoneTab(
  pathname: string,
  tabs: readonly PhoneTab[],
): PhoneTab["key"] | "menu" {
  const here = placeHere(pathname);
  if (!here) return "menu";
  const isTasks = here.page === TASKS && tabs.some(({ key }) => key === "tasks");
  if (isTasks) return "tasks";
  return tabs.some(({ key }) => key === here.place) ? here.place : "menu";
}
