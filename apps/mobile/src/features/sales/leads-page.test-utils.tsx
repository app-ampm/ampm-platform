import type { LeadView, MeResponse } from "@ampm/core";

import type { Route } from "../../test/api";
import { InNewLook } from "../../test/new-look";
import type { screen } from "../../test/render";
import { LeadsScreen, type LeadsScreenProps } from "./leads-screen";
import { leadFixture, ok, renderWithApi, STAFF_USER_ID, staffMeFixture } from "./sales.test-utils";

/* The leads page of the team's new look with four leads in it, for its tests at a desk and on a phone. Tests only. */

const DAY = 24 * 3_600_000;
const inDays = (days: number): string => new Date(Date.now() + days * DAY).toISOString();
const OWNER = { ownerUserId: STAFF_USER_ID, ownerName: "Sana Verma", requestedDemo: false };
export const id = (last: number): string => `018f0000-0000-7000-8000-00000000000${last}`;

export const FRESH = leadFixture({ id: id(1), name: "Rohit Malhotra", createdAt: inDays(-1) });
export const CALM = leadFixture({
  ...OWNER,
  id: id(2),
  name: "Meera Iyer",
  status: "contacted",
  nextFollowUpAt: inDays(5),
  guestEstimate: null,
});
export const LATE = leadFixture({
  ...OWNER,
  id: id(3),
  name: "Kabir Shah",
  status: "demo_offered",
  nextFollowUpAt: inDays(-2),
});
export const GONE = leadFixture({ ...OWNER, id: id(4), name: "Priya Nair", status: "closed" });
export const LEADS = [FRESH, CALM, LATE, GONE];

export interface Opened {
  /** What the menu around the page would be drawn in; the test mocks the width itself. */
  readonly window?: "phone" | "desktop";
  readonly status?: LeadsScreenProps["status"];
  readonly roles?: MeResponse["roles"];
  readonly leads?: readonly LeadView[];
  readonly nextCursor?: string | null;
  readonly routes?: Readonly<Record<string, Route>>;
}

/** The page as someone of these roles has it, and what it asked the server for. */
export async function openLeads({
  window = "desktop",
  status,
  roles = ["SM"],
  leads = LEADS,
  ...rest
}: Opened = {}) {
  const me = staffMeFixture(roles);
  const asked: URLSearchParams[] = [];
  const answer = (url: URL, init: RequestInit | undefined): Response => {
    const route = rest.routes?.[`${init?.method ?? "GET"} ${url.pathname}`];
    if (route) return route(init);
    if (url.pathname === "/me") return ok(me);
    if (url.pathname === "/crm/leads") {
      asked.push(url.searchParams);
      const stage = url.searchParams.get("status");
      const items = stage ? leads.filter((lead) => lead.status === stage) : leads;
      return ok({ items, nextCursor: rest.nextCursor ?? null });
    }
    return ok({ items: [], nextCursor: null });
  };
  await renderWithApi(
    <InNewLook me={me} window={window}>
      <LeadsScreen status={status} />
    </InNewLook>,
    (input, init) => Promise.resolve(answer(new URL(String(input)), init)),
  );
  return { asked };
}

/** The leads shown, by name, from the spoken names of their rows. */
export const shown = (
  part: { getAllByRole: typeof screen.getAllByRole },
  role: "link" | "button",
) =>
  part
    .getAllByRole(role)
    .map((row) => String(row.props.accessibilityLabel))
    .filter((label) => LEADS.some(({ name }) => label.includes(name)))
    .map((label) => LEADS.find(({ name }) => label.includes(name))?.name);
