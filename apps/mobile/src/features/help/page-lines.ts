import { ADMIN_SECTIONS } from "@/features/admin/admin-sections";
import type { StaffPage } from "@/navigation/staff-area.types";

type PageAddress = StaffPage["href"];

/** What the team's pages are for, one line each. The settings' pages have theirs on the settings list already. */
const LINES: readonly (readonly [PageAddress, string])[] = [
  ["/home", "What wants doing today, the most pressing first"],
  ["/home/calendar", "Functions, hotel visits and what is due, day by day"],
  ["/tasks", "What is yours to do, and by when"],
  ["/inbox", "Everyone who waits for an answer from AMPM, the longest wait first"],
  ["/chat", "What clients write to us, and your answers"],
  ["/enquiries", "The dates clients ask about, up to the proposal we send them"],
  ["/weddings/requests", "What families ask for their wedding, and who answers"],
  ["/leads", "People who asked about AMPM, and the next step with each"],
  ["/leads/accounts", "Our clients: their plan, and who of the family signs in"],
  ["/leads/funnel", "Where people hear of us, and how many become clients"],
  ["/leads/saved-hotels", "What each client has kept while looking"],
  ["/weddings", "Every wedding you work on, with all that belongs to it"],
  ["/weddings/new", "Open a wedding for a client"],
  ["/guests", "The families who are invited, and what they answered"],
  ["/guests/find", "Any guest by name or number, with their room and their journey"],
  ["/guests/headcount", "How many come to each function, and what they eat"],
  ["/guests/rooms", "Who sleeps where, and who still needs a room"],
  ["/guests/travel", "How guests come and go home, and the cars that meet them"],
  ["/guests/arrivals", "Who is here, who is due and who is late"],
  ["/guests/departures", "Who has left, and who is still here"],
  ["/guests/help", "Guests who need us, and who looks after each"],
  ["/guests/links", "Whom to call, and each family’s own link"],
  ["/guests/new", "Write a family in by hand"],
  ["/guests/import", "Many families at once, from a spreadsheet"],
  ["/hotels-admin", "Our hotels, with their photos, rooms and rates"],
  ["/hotels-admin/destinations", "The places our hotels are in"],
  ["/hotels-admin/verifications", "What we were told too long ago, to ask the hotel again"],
  ["/hotels-admin/requests", "What we asked, and what the hotels said"],
  ["/hotels-admin/import", "Many hotels at once, from a spreadsheet"],
  ["/vendors", "Everyone we can book, from flowers to music"],
  ["/vendors/categories", "The kinds of work a vendor can do"],
  ["/finance", "What clients owe for their plans, and what has come in"],
  ["/finance/weddings", "What families pay, and what we owe"],
  ["/finance/reconciliation", "What reached the bank, beside what AMPM has"],
  ["/finance/books", "Every invoice, payment and cost, in one Excel file"],
  ["/finance/reports", "What the numbers say about our weddings"],
  ["/account", "Who you are here, and what we send you"],
  ["/account/notifications", "What happened, the newest first"],
  ["/help", "What each of your pages is for"],
];

/**
 * What a page of the team's is for, by its address: under its name in Help and on the welcome of a new colleague
 * (D-476). A page without its line fails `help.format.test.ts`.
 *
 *   PAGE_LINES.get("/vendors"); // "Everyone we can book, from flowers to music"
 */
export const PAGE_LINES: ReadonlyMap<string, string> = new Map<string, string>([
  ...LINES,
  ...ADMIN_SECTIONS.map(({ href, subtitle }) => [href, subtitle] as const),
]);
