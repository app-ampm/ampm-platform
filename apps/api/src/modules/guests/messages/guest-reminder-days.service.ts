import { Injectable } from "@nestjs/common";
import type { GuestRemindersPolicy } from "@ampm/core";

import { isoDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { GuestSettingsRepository } from "../guest-settings.repository.js";
import { reminderDay } from "./chase-days.js";
import { GuestAsksRepository, NEVER_ASKED } from "./guest-asks.repository.js";
import { GuestHomesRepository, isUnanswered, type HomeRow } from "./guest-homes.repository.js";

/** A home that has not answered, and the day its next reminder goes. */
export interface HomeDue {
  readonly home: HomeRow;
  readonly on: string;
}

interface Asking {
  /** The first day on which reminders can still go: one that was due before it goes on it. */
  readonly from: string;
  readonly weddingEnds: Date;
  readonly tx?: Prisma.TransactionClient;
}

/** Which homes are to be reminded, and when (AC-10.10, D-375). It writes nothing. */
@Injectable()
export class GuestReminderDays {
  constructor(
    private readonly config: ConfigService,
    private readonly homes: GuestHomesRepository,
    private readonly asks: GuestAsksRepository,
    private readonly settings: GuestSettingsRepository,
  ) {}

  policy(): Promise<GuestRemindersPolicy> {
    return this.config.get("guests.reminders");
  }

  /** The homes with a reminder still to come. None is due once the last day to answer, or the wedding, is over. */
  async of(projectId: string, { from, weddingEnds, tx }: Asking): Promise<HomeDue[]> {
    const policy = await this.policy();
    const everybody = { side: null, language: null, ids: null };
    const homes = (await this.homes.among(projectId, everybody, tx)).filter(isUnanswered);
    const asks = await this.asks.ofWedding(projectId, tx);
    const replyBy = (await this.settings.find(projectId, tx))?.replyBy ?? null;
    const ends = isoDay(weddingEnds);
    const until = replyBy !== null && replyBy < ends ? replyBy : ends;
    return homes.flatMap((home) => {
      const due = reminderDay(asks.get(home.id) ?? NEVER_ASKED, policy);
      if (due === null) return [];
      const on = due > from ? due : from;
      return on > until ? [] : [{ home, on }];
    });
  }
}
