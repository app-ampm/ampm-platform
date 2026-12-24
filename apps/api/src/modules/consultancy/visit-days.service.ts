import { Injectable } from "@nestjs/common";
import { addDays, indiaDay, indiaMoment, type CalendarEntry } from "@ampm/core";

import { isOnTeam, type CalendarAsk } from "../../calendar/calendar-ask.js";
import { istTime } from "../../common/ist-time.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { listReach } from "../../policy/list-reach.js";
import type { Principal } from "../../policy/principal.types.js";
import { EnquiryInsightsRepository } from "./enquiry-insights.repository.js";
import { SiteVisitsRepository, type VisitDayRow } from "./site-visits.repository.js";

/** The visits this person reads: all of them, or those of the weddings they are on; null for none. */
function visitReach(principal: Principal): Prisma.SiteVisitWhereInput | null {
  const scope = listReach(principal, "consultancy.site_visits.read");
  if (scope === "all") return {};
  if (scope !== "assigned" || principal.type === "system") return null;
  const projectIds = principal.memberships.map(({ projectId }) => projectId);
  return { enquiry: { projectId: { in: projectIds } } };
}

/**
 * The visits to hotels on the team's calendar (TW-02, D-341), for who reads them: those to come and those that took
 * place, of the weddings asked about or of a client with none yet.
 */
@Injectable()
export class VisitDays {
  constructor(
    private readonly visits: SiteVisitsRepository,
    private readonly insights: EnquiryInsightsRepository,
  ) {}

  async on(principal: Principal, ask: CalendarAsk): Promise<CalendarEntry[]> {
    const reach = visitReach(principal);
    if (!reach) return [];
    const from = indiaMoment(ask.from, "00:00");
    const before = indiaMoment(addDays(ask.to, 1), "00:00");
    const found = await this.visits.between(reach, from, before);
    const rows = found.filter(({ enquiry: { projectId } }) => {
      return projectId === null || ask.weddings.has(projectId);
    });
    const about = await this.insights.extrasFor(rows.map(({ enquiry }) => enquiry));
    return rows.map((row) => {
      const { hotelName, accountName } = about.get(row.enquiry.id) ?? {};
      return entryOf(principal, ask, row, { hotel: hotelName ?? "", client: accountName ?? "" });
    });
  }
}

interface VisitNames {
  readonly hotel: string;
  readonly client: string;
}

function entryOf(
  principal: Principal,
  ask: CalendarAsk,
  { id, scheduledAt, status, enquiry }: VisitDayRow,
  { hotel, client }: VisitNames,
): CalendarEntry {
  const { projectId, assignedUserId } = enquiry;
  const isTheirs = principal.type !== "system" && assignedUserId === principal.userId;
  return {
    kind: "visit",
    id,
    day: indiaDay(scheduledAt),
    time: istTime(scheduledAt),
    title: hotel,
    client,
    enquiryId: enquiry.id,
    isConfirmed: status !== "proposed",
    isMine: isTheirs || (projectId !== null && isOnTeam(principal, projectId)),
    wedding: (projectId !== null && ask.weddings.get(projectId)) || null,
  };
}
