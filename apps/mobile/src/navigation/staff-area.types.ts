import type { Subject } from "@ampm/policy";
import type { IconName } from "@ampm/ui";
import type { Href } from "expo-router";

/* What the staff workspace's menu is made of; the areas themselves are in `staff-area-list.ts`. */

export type StaffAreaKey =
  | "home"
  | "chat"
  | "enquiries"
  | "leads"
  | "hotels"
  | "weddings"
  | "guests"
  | "vendors"
  | "tasks"
  | "finance"
  | "settings";

/** The routes of the staff workspace's areas: each is the area's top-level screen. */
export type StaffAreaPath =
  | "/home"
  | "/chat"
  | "/enquiries"
  | "/leads"
  | "/hotels-admin"
  | "/weddings"
  | "/guests"
  | "/vendors"
  | "/tasks"
  | "/finance"
  | "/account";

/** A page inside an area: the menu lists it under the area while the area is open. */
export interface StaffPage {
  readonly label: string;
  readonly href: Extract<Href, string>;
  /** The key a role must grant to see the page, or any one of several; `null` for everyone who has the area. */
  readonly permission: string | readonly string[] | null;
  /** Also shown to a role whose grant is limited to records about one of these, as an area's own is. */
  readonly about?: readonly Subject[] | undefined;
  readonly isAboutEveryone?: boolean | undefined;
  /** The switch that must be on for the page to be there, in an area that is there without it (D-325). */
  readonly feature?: string | undefined;
  /** More keys that open it, each for as long as a second switch is on: the guests' report among the reports (D-377). */
  readonly alsoWith?:
    readonly { readonly feature: string; readonly permission: string }[] | undefined;
}

export interface StaffArea {
  readonly key: StaffAreaKey;
  /** The menu's name for the area. */
  readonly label: string;
  /** The phone tab's short name. */
  readonly tabLabel: string;
  readonly icon: IconName;
  /** Its own screen; for whoever has only pages of it (`isAlsoItsPages`), the first of theirs. */
  readonly href: StaffPage["href"];
  /** The read key a role must grant to see the area; `null` for an area every staff member has. */
  readonly permission: string | null;
  /**
   * Also shown to a role whose grant of the key is limited to records about one of these subjects
   * (`holdsFor`): Hotel's and Guest Relations' live chat (D-223).
   */
  readonly about?: readonly Subject[] | undefined;
  /**
   * The list behind it covers every client, so the server refuses a grant limited to the person's own
   * weddings (`can`, not `holds`): the entry stays out of their menu (a Project Manager's client
   * accounts).
   */
  readonly isAboutEveryone?: boolean | undefined;
  /**
   * The switch with which such a list narrows to the person's own weddings instead of being refused, so
   * the entry joins their menu (a Project Manager's enquiries, D-306).
   */
  readonly narrowsWith?: string | undefined;
  /** The switch that must be on for anyone to have the area (`MeResponse.features`, D-306). */
  readonly feature?: string | undefined;
  /**
   * Also there for a role that doesn't open its own screen but does open a page a switch brought: a Project
   * Manager's reports, in Finance (D-342).
   */
  readonly isAlsoItsPages?: boolean | undefined;
  readonly pages?: readonly StaffPage[] | undefined;
}
