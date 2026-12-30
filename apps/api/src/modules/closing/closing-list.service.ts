import { Injectable } from "@nestjs/common";
import {
  CLOSING_NAMES,
  closingKey,
  errors,
  indiaDay,
  isClosingSettled,
  lastReadDay,
  listInWords,
  type ClosingItem,
  type ClosingKey,
  type ClosingList,
} from "@ampm/core";
import { mayOnClosing } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ClosingListRepository } from "./closing-list.repository.js";
import { toClosingItem } from "./closing-list.view.js";
import { ClosingRecords } from "./closing-records.service.js";

/**
 * What is settled before a wedding is closed (TW-45, D-427), each item with what the wedding's records say of it now: a
 * tick whose records changed since counts as open. Every role reads the items it settles, and how many are done.
 */
@Injectable()
export class ClosingLists {
  constructor(
    private readonly records: WeddingRecords,
    private readonly items: ClosingListRepository,
    private readonly standing: ClosingRecords,
    private readonly config: ConfigService,
  ) {}

  async read(principal: Principal, access: Access, projectId: string): Promise<ClosingList> {
    const { closedAt, clientAccessUntil } = await this.records.require(
      principal,
      access,
      projectId,
    );
    const [all, readUntil] = await Promise.all([
      this.all(projectId),
      clientAccessUntil ? indiaDay(clientAccessUntil) : this.readUntil(new Date()),
    ]);
    const caller = toPolicyPrincipal(principal);
    return {
      items: all.filter(({ key }) => mayOnClosing(caller, "read", key, projectId)),
      settled: all.filter(isClosingSettled).length,
      total: all.length,
      closedOn: closedAt && indiaDay(closedAt),
      readUntil,
    };
  }

  /** The last day a family reads its wedding, when it closes now. */
  async readUntil(now: Date): Promise<string> {
    const { readMonths } = await this.config.get("wedding_day.closing");
    return lastReadDay(indiaDay(now), readMonths);
  }

  /** Refuses to close a wedding of which something is still to settle, and names it (AC-15.5). */
  async assertSettled(projectId: string, tx: Prisma.TransactionClient): Promise<void> {
    const open = (await this.all(projectId, tx)).filter((item) => !isClosingSettled(item));
    if (open.length === 0) return;
    const names = listInWords(open.map(({ key }) => CLOSING_NAMES[key]));
    throw errors.conflict(`Still to settle: ${names}`);
  }

  /** How many items of a wedding are still to settle, for a report of those being closed (D-430). */
  async leftOf(projectId: string): Promise<number> {
    return (await this.all(projectId)).filter((item) => !isClosingSettled(item)).length;
  }

  /** What is still open of one item; null once nothing is. */
  async openOf(projectId: string, key: ClosingKey): Promise<string | null> {
    return (await this.standing.open(projectId))[key].words;
  }

  private async all(projectId: string, tx?: Prisma.TransactionClient): Promise<ClosingItem[]> {
    const [rows, open] = await Promise.all([
      this.items.items(projectId, tx),
      this.standing.open(projectId, tx),
    ]);
    return closingKey.options.map((key) => toClosingItem(key, rows.get(key), open[key]));
  }
}
