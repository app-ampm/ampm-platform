import { Injectable } from "@nestjs/common";
import {
  isAppError,
  phoneChange,
  recordOf,
  type AppError,
  type PhoneChange,
  type PhoneChangeAnswer,
  type PhoneChangeOutcome,
  type PhoneChangesAnswer,
  type PhoneChangesRequest,
} from "@ampm/core";

import { ChangedMeanwhile } from "../../common/as-seen.js";
import { AppLogger } from "../../common/logger.service.js";
import { byOurClock } from "../../common/when-it-happened.js";
import { Prisma } from "../../generated/prisma/client.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { PhoneChangeTakers } from "./phone-change-takers.js";
import { PhoneChangesRepository } from "./phone-changes.repository.js";

const CLASHED = "Somebody else changed this before AMPM heard of yours, so theirs stands.";
const NOT_ON_IT = "You are no longer on this wedding, so AMPM didn’t take this.";
const GONE = "This isn’t there any more, or isn’t yours to change any more.";
const NOT_READ = "This version of the app is too old for it. Update the app and do it again.";
const NOT_TAKEN = "AMPM couldn’t take this. Do it again.";

/** What became of a change, once that is final. */
interface Decision {
  readonly outcome: PhoneChangeOutcome;
  readonly message: string | null;
  readonly stands: string | null;
}
const refused = (message: string): Decision => ({ outcome: "refused", message, stands: null });
const APPLIED: Decision = { outcome: "applied", message: null, stands: null };

/** Ends the transaction of a change that was sent twice at once, and that the other one has just made. */
class MadeAlready extends Error {}

/** Why a change can never be made; null for a fault that may be gone when it is sent again. */
function reasonOf(error: unknown): string | null {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return NOT_TAKEN;
  }
  return isAppError(error) ? wordsOf(error) : null;
}

function wordsOf({ code, message, details }: AppError): string | null {
  if (code === "not_found") return GONE;
  if (code === "validation_failed") return details?.[0]?.message ?? NOT_TAKEN;
  return code === "forbidden" || code === "conflict" ? message : null;
}

/**
 * Takes what a phone did without a signal (AC-33.2, AC-33.3, D-413): one after another, each once, with the time it was
 * done at. Where somebody else was faster their change stands, and this one is written down beside it. A change that
 * could not be decided is answered `later`, and so is everything after it on the same record, and all of a list that
 * comes with somebody else's sign-in.
 */
@Injectable()
export class PhoneChanges {
  constructor(
    private readonly records: WeddingRecords,
    private readonly takers: PhoneChangeTakers,
    private readonly changes: PhoneChangesRepository,
    private readonly logger: AppLogger,
  ) {}

  async take(
    principal: Principal,
    { sentAt, madeBy, changes }: PhoneChangesRequest,
    now = new Date(),
  ): Promise<PhoneChangesAnswer> {
    if (madeBy !== staffId(principal)) return { answers: changes.map(later) };
    const answers: PhoneChangeAnswer[] = [];
    const undecided = new Set<string>();
    for (const sent of changes) {
      const change = phoneChange.safeParse(sent).data;
      if (!change) {
        answers.push({ id: sent.id, outcome: "refused", message: NOT_READ });
        continue;
      }
      const happenedAt = byOurClock(change.happenedAt, sentAt, now);
      const answer = undecided.has(recordOf(change))
        ? later(change)
        : await this.one(principal, { ...change, happenedAt });
      if (answer.outcome === "later") undecided.add(recordOf(change));
      answers.push(answer);
    }
    return { answers };
  }

  private async one(principal: Principal, change: PhoneChange): Promise<PhoneChangeAnswer> {
    const { id, kind } = change;
    try {
      const { outcome, message } =
        (await this.decided(principal, id)) ?? (await this.decide(principal, change));
      return { id, outcome, message };
    } catch (error) {
      // The other one's answer is there now, and this one gets it when the phone asks again.
      if (error instanceof MadeAlready) return later(change);
      this.logger.error("day_phone.change_undecided", { kind, change: id }, error);
      return later(change);
    }
  }

  /** What became of one that was sent before; nothing is told of somebody else's. */
  private async decided(
    principal: Principal,
    id: string,
  ): Promise<Pick<Decision, "outcome" | "message"> | null> {
    const known = await this.changes.find(id);
    return known && known.userId !== staffId(principal) ? refused(NOT_TAKEN) : known;
  }

  /** Makes it, and writes down what became of it: nothing of one for a wedding they have nothing to do with. */
  private async decide(principal: Principal, change: PhoneChange): Promise<Decision> {
    try {
      await this.records.readable(principal, change.projectId);
    } catch (error) {
      if (isAppError(error) && error.code === "not_found") return refused(NOT_ON_IT);
      throw error;
    }
    const decision = await this.make(principal, change);
    if (decision.outcome !== "applied") {
      await this.changes.addNotTaken({ ...rowOf(principal, change, decision), request: change });
    }
    return decision;
  }

  private async make(principal: Principal, change: PhoneChange): Promise<Decision> {
    try {
      await this.takers.take(principal, change, async (tx) => {
        const isFirst = await this.changes.add(rowOf(principal, change, APPLIED), tx);
        if (!isFirst) throw new MadeAlready();
      });
      return APPLIED;
    } catch (error) {
      if (error instanceof ChangedMeanwhile) {
        await this.keepWords(principal, change);
        return { outcome: "clashed", message: CLASHED, stands: error.stands };
      }
      const reason = reasonOf(error);
      if (reason === null) throw error;
      return refused(reason);
    }
  }

  /** Where they may not write about it any more, their words are still in what is written down of the clash. */
  private async keepWords(principal: Principal, change: PhoneChange): Promise<void> {
    try {
      await this.takers.keepWords(principal, change);
    } catch (error) {
      if (reasonOf(error) === null) throw error;
    }
  }
}

const later = ({ id }: { readonly id: string }): PhoneChangeAnswer => ({
  ...{ id, outcome: "later", message: null },
});

const rowOf = (principal: Principal, change: PhoneChange, decision: Decision) => ({
  ...{ id: change.id, projectId: change.projectId, kind: change.kind, ...decision },
  userId: staffId(principal),
  recordId: recordOf(change),
  happenedAt: new Date(change.happenedAt),
});
