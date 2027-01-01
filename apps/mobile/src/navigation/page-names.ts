import { APPROVALS_AREA, CHAT_AREA, CLIENT_AREAS } from "./client-areas";
import { INBOX, STAFF_AREAS } from "./staff-area-list";
import { STAFF_PLACES } from "./staff-place-list";

/** The pages a menu lists, by the menu's own words, so the tab and the menu never disagree. */
const LISTED = [
  ...CLIENT_AREAS,
  APPROVALS_AREA,
  CHAT_AREA,
  ...STAFF_AREAS,
  ...STAFF_AREAS.flatMap(({ pages = [] }) => pages),
].map(({ href, label }) => [href, label] as const);

/**
 * The rest, by their route. A record's page says what kind of page it is and never whose: a tab, the
 * browser's history and a shared screen are seen by others.
 */
const UNLISTED = {
  "/+not-found": "Page not found",
  "/account/notification-preferences": "What we send you",
  "/activate": "Activate your account",
  "/admin": "Settings",
  "/admin/users/[userId]": "Team member",
  "/chat/[id]": "Chat",
  "/demo": "Your demo",
  "/enquiries/[id]": "Hotel request",
  "/enquiries/[id]/preview": "What the client sees",
  "/enquiries/[id]/proposal": "Proposal",
  "/finance/reports/[report]": "Report",
  "/forgot-password": "Forgot your password",
  "/gallery": "Component gallery",
  // The menu calls it Today, beside the calendar it is listed with.
  "/home": "Home",
  [INBOX]: "Inbox",
  "/guests/[projectId]/[householdId]": "Household",
  "/guests/help/[projectId]/[helpId]": "Guest who needs help",
  "/guests/[projectId]/[householdId]/edit": "Edit household",
  "/hotels/[id]": "Hotel",
  "/hotels/compare": "Compare hotels",
  "/hotels/destinations": "Places",
  "/hotels/destinations/[id]": "Place",
  "/hotels/saved": "Saved hotels",
  "/hotels-admin/[hotelId]": "Hotel photos",
  "/hotels-admin/[hotelId]/details": "Hotel",
  "/hotels-admin/[hotelId]/documents": "Hotel files",
  "/hotels-admin/[hotelId]/edit": "Edit hotel",
  "/hotels-admin/[hotelId]/preview": "What clients see",
  "/hotels-admin/[hotelId]/rates": "Hotel rates",
  "/hotels-admin/[hotelId]/references": "Past weddings",
  "/hotels-admin/new": "Add a hotel",
  "/hotels-admin/requests/[requestId]": "Hotel form",
  "/leads/[id]": "Lead",
  "/leads/accounts/[accountId]": "Client account",
  "/leads/subscriptions/[subscriptionId]": "Client’s plan",
  "/portal/approvals/decided": "What you decided",
  "/portal/chat/[id]": "Chat",
  "/portal/chat/new": "Ask AMPM",
  "/portal/plan": "Your plan",
  "/portal/proposals/[id]": "Proposal",
  "/portal/proposals/[id]/accept": "Accept the proposal",
  "/portal/requests/[id]": "Enquiry",
  "/portal/requests/new": "Ask about your dates",
  "/portal/wedding/about": "About your wedding",
  "/portal/wedding/designs": "Your designs",
  "/portal/wedding/designs/[designId]": "Design",
  "/portal/wedding/files": "Your files",
  "/portal/wedding/guests": "Your guests",
  "/portal/wedding/menus": "Your menus",
  "/portal/wedding/menus/[menuId]": "Menu",
  "/portal/wedding/invitations": "Your invitations",
  "/portal/wedding/invitations/[invitationId]": "Invitation",
  "/portal/wedding/vendors": "Your vendors",
  "/portal/wedding/vendors/choose": "Choose a vendor",
  "/portal/wedding/vendors/[optionId]": "Vendor",
  "/portal/wedding/budget": "Your budget",
  "/portal/wedding/budget/[lineId]": "Budget line",
  "/portal/wedding/payments/[milestoneId]": "Payment",
  "/portal/wedding/details": "Wedding details",
  "/portal/wedding/functions/[functionId]": "Function",
  "/portal/wedding/requests": "Your requests",
  "/portal/wedding/requests/[requestId]": "Request",
  "/portal/wedding/requests/new": "Ask for anything",
  "/reset-password": "Choose a new password",
  "/sign-in": "Sign in",
  "/tasks/[taskId]": "Task",
  "/vendors/[vendorId]": "Vendor",
  "/vendors/[vendorId]/edit": "Edit vendor",
  "/vendors/[vendorId]/photos": "Vendor’s photos",
  "/vendors/[vendorId]/preview": "What families see",
  "/vendors/new": "Add a vendor",
  "/weddings/[projectId]": "Wedding",
  "/weddings/[projectId]/approvals": "Approvals of the wedding",
  "/weddings/[projectId]/budget": "Budget of the wedding",
  "/weddings/[projectId]/budget/[lineId]": "Budget line",
  "/weddings/[projectId]/contracts": "Contracts of the wedding",
  "/weddings/[projectId]/contracts/[contractId]": "Contract",
  "/weddings/[projectId]/designs": "Designs of the wedding",
  "/weddings/[projectId]/designs/[designId]": "Design",
  "/weddings/[projectId]/files": "Files of the wedding",
  "/weddings/[projectId]/invitations": "Invitations of the wedding",
  "/weddings/[projectId]/invitations/[invitationId]": "Invitation",
  "/weddings/[projectId]/invitations/send": "Send to the guests",
  "/weddings/[projectId]/invitations/sent/[batchId]": "What was sent",
  "/weddings/[projectId]/menus": "Menus of the wedding",
  "/weddings/[projectId]/menus/[menuId]": "Menu",
  "/weddings/[projectId]/production": "Artists and stage",
  "/weddings/[projectId]/today": "On the day",
  "/weddings/[projectId]/check-in": "Check guests in",
  "/weddings/[projectId]/run-of-show": "Run of show",
  "/weddings/[projectId]/readiness": "Checks before the functions",
  "/weddings/[projectId]/roster": "Staff roster",
  "/weddings/[projectId]/incidents": "Incidents",
  "/weddings/[projectId]/lost-and-found": "Lost and found",
  "/weddings/[projectId]/closing": "Closing",
  "/weddings/[projectId]/rooms": "Rooms held for the wedding",
  "/weddings/[projectId]/vendors": "Vendors of the wedding",
  "/weddings/[projectId]/vendors/[optionId]": "Vendor of the wedding",
  "/weddings/[projectId]/payments": "Payments of the wedding",
  "/weddings/[projectId]/payments/[milestoneId]": "Milestone",
  "/weddings/[projectId]/bills/[billId]": "Invoice to pay",
  "/weddings/[projectId]/edit": "Edit wedding",
  "/weddings/[projectId]/functions": "Functions of the wedding",
  "/weddings/[projectId]/functions/[functionId]": "Function",
  "/weddings/[projectId]/people": "People on the wedding",
  "/weddings/[projectId]/requests": "Requests of the wedding",
  "/weddings/[projectId]/hotels": "Hotels of the wedding",
  "/weddings/requests/[requestId]": "Request",
} as const;

const NAMES: ReadonlyMap<string, string> = new Map([...LISTED, ...Object.entries(UNLISTED)]);

/** The first page of a place whose own name says more than the page's: Home, not Today; Inbox, not Everything. */
const NAMED_BY_PLACE: ReadonlySet<string> = new Set(["/home", INBOX]);

/** What the team's new menu calls the pages it names otherwise. */
const NEW_NAMES: ReadonlyMap<string, string> = new Map(
  STAFF_PLACES.flatMap(({ pages }) => pages)
    .filter(({ href }) => !NAMED_BY_PLACE.has(href))
    .map(({ href, label }) => [href, label]),
);

/**
 * What a page is called, by the segments of its route, as `useSegments` gives them. The first page,
 * which only decides where to go, has no name.
 *
 * @example
 * pageName(["leads", "[id]"]); // "Lead"
 */
export function pageName(segments: readonly string[], hasNewMenu = false): string | undefined {
  const route = `/${segments.join("/")}`;
  return (hasNewMenu ? NEW_NAMES.get(route) : undefined) ?? NAMES.get(route);
}

/**
 * The browser tab's words for a page: its name first, since a narrow tab shows only the start, then AMPM
 * unless the name ends with it.
 *
 * @example
 * pageTitle(["enquiries"]); // "Enquiries, AMPM"
 */
export function pageTitle(segments: readonly string[], hasNewMenu = false): string {
  const name = pageName(segments, hasNewMenu);
  if (name === undefined) return "AMPM";
  return name.endsWith("AMPM") ? name : `${name}, AMPM`;
}
