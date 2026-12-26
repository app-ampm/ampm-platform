/*
 * Which wedding a path is in, and which page of it. Apart from what draws those pages (`wedding-pages.ts`): the team's
 * menu asks on every page, and a browser fetches it before any of them.
 */

/** The parts of a wedding, each a page of its own, by the last word of its address; the first has none. */
export const WEDDING_SECTIONS = [
  "overview",
  "functions",
  "people",
  "designs",
  "invitations",
  "menus",
  "files",
  "hotels",
  "rooms",
  "vendors",
  "contracts",
  "budget",
  "payments",
  "approvals",
  "requests",
  "today",
  "run-of-show",
  "check-in",
  "roster",
  "incidents",
  "lost-and-found",
  "production",
  "readiness",
  "closing",
] as const;
export type WeddingSection = (typeof WEDDING_SECTIONS)[number];

/** Where a path is in a wedding. */
export interface WeddingHere {
  readonly projectId: string;
  /** The page of it that is open, or that what is open is under: Contracts, on one of them. */
  readonly section: WeddingSection;
  /** That page itself, one thing under it, or the form that changes the wedding. */
  readonly on: "page" | "record" | "form";
}

/** What stands beside the weddings at the same depth as one of them. */
const NOT_A_WEDDING: ReadonlySet<string> = new Set(["new", "requests"]);
/** An invoice to pay is opened from Payments, at an address of its own. */
const BILLS = "bills";

/**
 * The wedding a path is in and the page of it; null anywhere else.
 *
 * @example
 * weddingHere("/weddings/018f/contracts/7"); // { projectId: "018f", section: "contracts", on: "record" }
 * weddingHere("/weddings/requests"); // null
 */
export function weddingHere(pathname: string): WeddingHere | null {
  const [, area, projectId, part, record] = pathname.split("/");
  if (area !== "weddings" || !projectId || NOT_A_WEDDING.has(projectId)) return null;
  if (part === undefined) return { projectId, section: "overview", on: "page" };
  if (part === "edit") return { projectId, section: "overview", on: "form" };
  if (part === BILLS) return { projectId, section: "payments", on: "record" };
  const section = WEDDING_SECTIONS.find((each) => each === part);
  return section ? { projectId, section, on: record ? "record" : "page" } : null;
}
