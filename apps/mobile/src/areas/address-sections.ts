import type { ClientSection } from "./client-sections";
import type { TeamSection } from "./team-sections";

export type SectionAhead =
  | { readonly side: "staff"; readonly section: TeamSection }
  | { readonly side: "client"; readonly section: ClientSection };

const team = (section: TeamSection): SectionAhead => ({ side: "staff", section });
const client = (section: ClientSection): SectionAhead => ({ side: "client", section });

/** The beginnings of the app's addresses, each with the section its page is in. */
const ADDRESSES: Readonly<Record<string, SectionAhead>> = {
  "/home": team("home"),
  "/home/calendar": team("today"),
  "/tasks": team("today"),
  "/inbox": team("today"),
  "/chat": team("today"),
  "/leads": team("clients"),
  "/enquiries": team("clients"),
  "/hotels-admin": team("hotels"),
  "/weddings": team("weddings"),
  "/guests": team("guests"),
  "/vendors": team("weddings"),
  "/finance": team("office"),
  "/admin": team("office"),
  "/help": team("office"),
  "/portal": client("home"),
  "/portal/requests/": client("talks"),
  "/portal/proposals": client("talks"),
  "/portal/chat": client("talks"),
  "/portal/approvals": client("wedding"),
  "/portal/wedding": client("wedding"),
  "/hotels": client("hotels"),
};

/** The address itself or anything under it; one that ends in a slash is only what is under it. */
const isAt = (pathname: string, address: string): boolean =>
  pathname === address || pathname.startsWith(address.endsWith("/") ? address : `${address}/`);

/**
 * The section an address opens, so a browser can fetch it before the page itself asks (D-351). Undefined for a page of
 * neither side: sign-in, the account.
 *
 *   sectionAt("/leads/018f"); // { side: "staff", section: "clients" }
 */
export function sectionAt(pathname: string): SectionAhead | undefined {
  const closest = Object.keys(ADDRESSES)
    .filter((address) => isAt(pathname, address))
    .reduce((best, address) => (address.length > best.length ? address : best), "");
  return ADDRESSES[closest];
}
