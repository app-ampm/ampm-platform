import { Injectable } from "@nestjs/common";
import { errors, WEDDINGS_FEATURE } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { weddingAccess, type WeddingState } from "../../policy/wedding-state.js";
import { ConfigService } from "../admin/config/config.service.js";
import { WeddingProjectsRepository } from "./wedding-projects.repository.js";

type Wedding = WeddingState & { readonly id: string };

const NO_SUCH_WEDDING = "No such wedding";

/**
 * The one that is meant when nobody says: the only wedding there is, or the only one that is not finished.
 *
 * @example
 * theOnlyOne([finishedLastYear, planned])?.id; // the planned one's
 */
export function theOnlyOne<T extends WeddingState>(weddings: readonly T[]): T | null {
  const ahead = weddings.filter(({ status }) => status !== "closed");
  const [first = null, ...others] = ahead.length > 0 ? ahead : weddings;
  return others.length === 0 ? first : null;
}

/**
 * Which wedding something a family starts is about, a chat first of all (D-315), so that the team working on
 * it reaches it. One that is named must be theirs, or it is the 404 of one that is not there; with none
 * named it is their only one, and null when several could be meant. Null for everyone while weddings are
 * switched off (D-304).
 */
@Injectable()
export class WeddingAbout {
  constructor(
    private readonly weddings: WeddingProjectsRepository,
    private readonly config: ConfigService,
  ) {}

  /** For one of the family: of the weddings they represent and may still read. */
  async forFamily(principal: Principal, named?: string): Promise<string | null> {
    return this.pick(() => this.weddings.forClient(principal), named);
  }

  /** For staff who write to a client: of the weddings of that account. */
  async forAccount(accountId: string, named?: string): Promise<string | null> {
    return this.pick(() => this.weddings.ofAccount(accountId), named);
  }

  /**
   * The wedding a new record of this client's joins by itself (D-347): the one it is `about` when that is
   * known, else their only one, of those not finished. A finished wedding takes nothing new, and of several
   * none is guessed: null, and the team adds the record by hand.
   */
  async joinedBy(accountId: string, about?: string | null): Promise<string | null> {
    if (!(await this.isOn())) return null;
    const ahead = (await this.weddings.ofAccount(accountId)).filter(
      ({ status, archivedAt }) => status !== "closed" && archivedAt === null,
    );
    const [first, ...others] = about ? ahead.filter(({ id }) => id === about) : ahead;
    return first && others.length === 0 ? first.id : null;
  }

  /** The weddings this person of a family is on and still reads, as they stand now (§3). */
  readBy(userId: string): Promise<string[]> {
    return this.weddings.readBy(userId, new Date());
  }

  /** Whether the time a family reads this wedding is over, so that what is written about it reaches none of them. */
  async isReadToTheEnd(id: string): Promise<boolean> {
    const state = await this.weddings.stateOf(id);
    return state === null || weddingAccess(state, new Date()) === "archived";
  }

  /** The weddings of that account its family still reads, by name, for staff to say which one is meant. */
  async choicesOf(accountId: string): Promise<{ readonly id: string; readonly name: string }[]> {
    if (!(await this.isOn())) return [];
    const now = new Date();
    return (await this.weddings.ofAccount(accountId))
      .filter((wedding) => weddingAccess(wedding, now) !== "archived")
      .map(({ id, name }) => ({ id, name }));
  }

  private async pick(read: () => Promise<readonly Wedding[]>, named?: string) {
    const readable = (await this.isOn()) ? await this.readable(read) : [];
    if (named === undefined) return theOnlyOne(readable)?.id ?? null;
    if (!readable.some(({ id }) => id === named)) throw errors.notFound(NO_SUCH_WEDDING);
    return named;
  }

  private async readable(read: () => Promise<readonly Wedding[]>): Promise<Wedding[]> {
    const now = new Date();
    return (await read()).filter((wedding) => weddingAccess(wedding, now) !== "archived");
  }

  private async isOn(): Promise<boolean> {
    return (await this.config.getFresh("feature.flags"))[WEDDINGS_FEATURE] === true;
  }
}
