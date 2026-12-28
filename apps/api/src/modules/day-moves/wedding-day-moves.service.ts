import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  listInWords,
  type WeddingBackRequest,
  type WeddingProjectStaffView,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { isoDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import {
  standingAt,
  WeddingStatusService,
  type WeddingMove,
} from "../projects/wedding-status.service.js";
import { ChecksRepository } from "../readiness/checks.repository.js";
import { readinessNow } from "./readiness-now.js";

type Tx = Prisma.TransactionClient;

const BACK: Readonly<Record<WeddingBackRequest["from"], Pick<WeddingMove, "to" | "notice">>> = {
  ready: { to: standingAt("pre_production"), notice: "wedding.not_ready" },
  live: { to: standingAt("ready"), notice: "wedding.not_live" },
};

/**
 * A wedding's moves around its days (matrix §7, D-419): ready once every confirmed function is, live, and one step back
 * with why. The status service makes them, as it does the moves before.
 */
@Injectable()
export class WeddingDayMoves {
  constructor(
    private readonly status: WeddingStatusService,
    private readonly functions: StandingFunctions,
    private readonly checks: ChecksRepository,
  ) {}

  markReady(principal: Principal, access: Access, id: string): Promise<WeddingProjectStaffView> {
    return this.status.move(principal, access, id, () => ({
      to: standingAt("ready"),
      refusal: "Only a wedding that is getting ready can be marked as ready",
      check: (tx) => this.assertFunctionsReady(id, tx),
      notice: "wedding.ready",
    }));
  }

  goLive(principal: Principal, access: Access, id: string): Promise<WeddingProjectStaffView> {
    return this.status.move(principal, access, id, ({ status }) => {
      // Only the System passes over "ready", with the first function that goes live.
      if (status === "pre_production") {
        throw errors.conflict(
          "Mark the wedding as ready first. It goes live by itself with its first function.",
        );
      }
      return {
        to: standingAt("live"),
        refusal: status === "live" ? "This wedding is live already" : "This wedding isn’t ready",
        notice: "wedding.live",
      };
    });
  }

  /** Every function is over, so what is left is to close it (D-426). */
  startClosing(principal: Principal, access: Access, id: string): Promise<WeddingProjectStaffView> {
    return this.status.move(principal, access, id, ({ status }) => {
      // It may go back to being closed, but not from here: that takes a Super Admin and a reason (D-427).
      if (status === "closed") {
        throw errors.conflict("This wedding is closed. Open it again with a reason.");
      }
      return {
        to: standingAt("closure"),
        refusal:
          status === "closure" ? "This wedding is being closed already" : "This wedding isn’t live",
        check: (tx) => this.assertAllOver(id, tx),
        notice: "wedding.closing",
      };
    });
  }

  takeBack(
    principal: Principal,
    access: Access,
    id: string,
    { from, reason }: WeddingBackRequest,
  ): Promise<WeddingProjectStaffView> {
    return this.status.move(principal, access, id, ({ status }) => {
      if (status !== from) throw errors.conflict("This wedding changed meanwhile; reload it");
      return {
        ...BACK[from],
        refusal: "This wedding can’t be taken back from here",
        check: (tx) => this.assertNoneBegun(id, tx),
        said: { reason },
      };
    });
  }

  private async assertFunctionsReady(projectId: string, tx: Tx): Promise<void> {
    const rows = await this.functions.list(projectId, tx);
    const confirmed = rows.filter(({ status }) => status === "confirmed");
    if (confirmed.length === 0) throw errors.conflict("None of its functions is confirmed yet");
    const checks = await this.checks.byFunction(projectId, tx);
    const now = new Date();
    const waiting = confirmed.filter(
      ({ id, wentLiveAt }) =>
        wentLiveAt === null && readinessNow(checks.get(id) ?? [], now) !== "ready",
    );
    if (waiting.length === 0) return;
    const names = listInWords(waiting.map(({ name }) => name));
    const are = waiting.length === 1 ? "isn’t" : "aren’t";
    throw errors.conflict(`${names} ${are} ready yet. Their checks say what is still open.`);
  }

  /** One that never went live here is over once its day is; one that did has to be finished. */
  private async assertAllOver(projectId: string, tx: Tx): Promise<void> {
    const today = indiaDay(new Date());
    const still = (await this.functions.list(projectId, tx)).filter(
      ({ readinessStatus, functionDate }) =>
        readinessStatus === "live"
          ? true
          : readinessStatus !== "completed" && isoDay(functionDate) >= today,
    );
    if (still.length === 0) return;
    const are = still.length === 1 ? "isn’t" : "aren’t";
    throw errors.conflict(`${listInWords(still.map(({ name }) => name))} ${are} over yet`);
  }

  /** A wedding whose functions have begun is live, whatever it says of itself. */
  private async assertNoneBegun(projectId: string, tx: Tx): Promise<void> {
    const begun = (await this.functions.list(projectId, tx)).filter(
      ({ wentLiveAt }) => wentLiveAt !== null,
    );
    if (begun.length === 0) return;
    const names = listInWords(begun.map(({ name }) => name));
    throw errors.conflict(`${names} went live already. Take that back first.`);
  }
}
