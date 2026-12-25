import { Injectable } from "@nestjs/common";
import {
  indiaDay,
  type GuestCallFigures,
  type HomesToCallPage,
  type HomesToCallQuery,
  type HomeToCall,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { listReach } from "../../../policy/list-reach.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { fullName } from "../guest-name.js";
import { GUESTS } from "../guest-reach.js";
import { GuestSettingsRepository } from "../guest-settings.repository.js";
import {
  GuestAsksRepository,
  NEVER_ASKED,
  type HomeAsks,
} from "../messages/guest-asks.repository.js";
import { GuestMessageClock } from "../messages/guest-message-clock.js";
import { callCursor, homesAfter, inCallOrder, type CallPlace } from "./call-order.js";
import { GuestCallsRepository, type LastCall } from "./guest-calls.repository.js";
import { HomesToCallRepository, type ListedHomeRow } from "./homes-to-call.repository.js";
import { whyCall } from "./why-call.js";

/** A home on the list, with all that put it there. */
interface CallableHome extends CallPlace {
  readonly asks: HomeAsks;
  readonly last: LastCall | undefined;
}

/** Whom of a home to ask for: the first adult who has a number, else the main contact. */
function whomToAsk({ guests }: ListedHomeRow): Pick<HomeToCall, "to" | "phone"> {
  const numberOf = (guest: ListedHomeRow["guests"][number]) => guest.phone ?? guest.whatsappNumber;
  const adults = guests.filter(({ ageBand }) => ageBand === "adult");
  const who = adults.find((guest) => numberOf(guest) !== null) ?? adults[0] ?? guests[0];
  return who ? { to: fullName(who), phone: numberOf(who) } : { to: null, phone: null };
}

function toHome(row: ListedHomeRow, home: CallableHome, seesGuests: boolean): HomeToCall {
  const { id, name, side, language, guests, links } = row;
  return {
    household: { id, name, side, language },
    people: guests.length,
    ...(seesGuests ? whomToAsk(row) : { to: null, phone: null }),
    reason: home.reason,
    from: home.from,
    askedAt: home.asks.askedAt?.toISOString() ?? null,
    openedAt: links[0]?.lastAccessedAt?.toISOString() ?? null,
    tries: home.last?.tries ?? 0,
    lastCall: home.last?.call ?? null,
  };
}

/** Whom the RSVP team calls today, and how the homes answer (TW-53, D-375). It is worked out each time, never stored. */
@Injectable()
export class HomesToCall {
  constructor(
    private readonly records: WeddingRecords,
    private readonly homes: HomesToCallRepository,
    private readonly calls: GuestCallsRepository,
    private readonly asks: GuestAsksRepository,
    private readonly settings: GuestSettingsRepository,
    private readonly config: ConfigService,
    private readonly clock: GuestMessageClock,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    projectId: string,
    { show, cursor, limit }: HomesToCallQuery,
  ): Promise<HomesToCallPage> {
    await this.records.require(principal, access, projectId);
    const today = indiaDay(this.clock.now());
    const all = await this.callable(projectId, today);
    const now = all.filter(({ from }) => from <= today);
    const me = staffId(principal);
    const mine = now.filter(({ last }) => last?.call.calledBy.id === me);
    // One whose time has not come is only on the list when somebody called it before.
    const later = all.filter(({ from, last }) => from > today && last !== undefined);
    const shown = homesAfter(inCallOrder({ now, mine, later }[show]), cursor);
    const page = shown.slice(0, limit);
    const last = page.at(-1);
    return {
      items: await this.view(principal, projectId, page),
      nextCursor: last && shown.length > limit ? callCursor(last) : null,
      counts: { now: now.length, mine: mine.length, later: later.length },
    };
  }

  async figures(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<GuestCallFigures> {
    await this.records.require(principal, access, projectId);
    const [counted, open, asks] = await Promise.all([
      this.homes.figures(projectId),
      this.homes.open(projectId),
      this.asks.ofWedding(projectId),
    ]);
    const lost = open.filter(({ id }) => (asks.get(id)?.failedAt ?? null) !== null);
    return { ...counted, notReached: lost.length };
  }

  private async callable(projectId: string, today: string): Promise<CallableHome[]> {
    const [open, asks, calls, settings, policy] = await Promise.all([
      this.homes.open(projectId),
      this.asks.ofWedding(projectId),
      this.calls.lastOnes(projectId),
      this.settings.find(projectId),
      this.config.get("guests.reminders"),
    ]);
    const rules = { today, replyBy: settings?.replyBy ?? null, policy };
    return open.flatMap(({ id, name, ...home }) => {
      const last = calls.get(id);
      const asked = asks.get(id) ?? NEVER_ASKED;
      const lastCall = last ? { ...last.call, calledAt: last.calledAt } : null;
      const why = whyCall({ ...home, asks: asked, lastCall }, rules);
      return why ? [{ id, name, ...why, asks: asked, last }] : [];
    });
  }

  private async view(
    principal: Principal,
    projectId: string,
    page: readonly CallableHome[],
  ): Promise<HomeToCall[]> {
    if (page.length === 0) return [];
    const rows = await this.homes.listed(
      projectId,
      page.map(({ id }) => id),
    );
    const byId = new Map(rows.map((row) => [row.id, row]));
    // The name and the number are a guest's, and a right to those of its own.
    const seesGuests = listReach(principal, `${GUESTS}.read`) !== null;
    return page.flatMap((home) => {
      const row = byId.get(home.id);
      return row ? [toHome(row, home, seesGuests)] : [];
    });
  }
}
