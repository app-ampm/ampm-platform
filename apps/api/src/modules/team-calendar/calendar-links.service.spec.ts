import { describe, expect, it, vi } from "vitest";

import type { PrismaService } from "../../db/prisma.service.js";
import type { CalendarTokens } from "../../identity/calendar-tokens.service.js";
import type { AuditService } from "../../policy/audit.service.js";
import type { PrincipalService } from "../../policy/principal.service.js";
import type { StaffPrincipal } from "../../policy/principal.types.js";
import { CalendarLinks } from "./calendar-links.service.js";
import type { TeamCalendarReads } from "./team-calendar.service.js";

const NOW = new Date("2026-12-24T20:00:00.000Z"); // past midnight in India: the 25th
const TOKEN = { id: "t1", userId: "u1", expiresAt: new Date("2027-03-01T00:00:00.000Z") };
const PM = { type: "staff", userId: "u1", roles: ["PM"], memberships: [] };

function links({ token = TOKEN as object | null, reader = PM as object | null } = {}) {
  const tokens = {
    find: vi.fn(() => Promise.resolve(token)),
    keep: vi.fn(() => Promise.resolve()),
  };
  const calendar = { between: vi.fn(() => Promise.resolve([])) };
  const service = new CalendarLinks(
    {} as PrismaService,
    tokens as unknown as CalendarTokens,
    {
      staff: () => Promise.resolve(reader as StaffPrincipal | null),
    } as unknown as PrincipalService,
    calendar as unknown as TeamCalendarReads,
    {} as AuditService,
  );
  return { service, tokens, calendar };
}

describe("the calendar behind a private link (D-341)", () => {
  it("is of the person who made it, from last month to a year and a month ahead by India's day", async () => {
    const { service, tokens, calendar } = links();
    expect((await service.feed("cal_x", NOW)).toString("utf8")).toContain("X-WR-CALNAME:AMPM");
    expect(calendar.between).toHaveBeenCalledWith(PM, { from: "2026-11-24", to: "2028-01-29" });
    expect(tokens.keep).toHaveBeenCalledWith(TOKEN, NOW);
  });

  it.each([
    ["no link has that secret", { token: null }],
    ["the person has left AMPM", { reader: null }],
    ["the person reads no weddings", { reader: { ...PM, roles: [] } }],
  ])("is a page that isn't there when %s, and keeps no link alive", async (_, what) => {
    const { service, tokens, calendar } = links(what);
    await expect(service.feed("cal_x", NOW)).rejects.toMatchObject({ code: "not_found" });
    expect(calendar.between).not.toHaveBeenCalled();
    expect(tokens.keep).not.toHaveBeenCalled();
  });
});
