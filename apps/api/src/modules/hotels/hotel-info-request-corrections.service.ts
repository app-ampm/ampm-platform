import { Injectable } from "@nestjs/common";
import { errors, type HotelInfoRequestCorrectionView } from "@ampm/core";

import { AuditService } from "../../policy/audit.service.js";
import { type Principal, staffId } from "../../policy/principal.types.js";
import {
  HotelInfoRequestCorrectionsRepository,
  type CorrectionRow,
} from "./hotel-info-request-corrections.repository.js";
import { NO_SUCH_REQUEST } from "./hotel-info-request-reader.js";
import { HotelInfoRequestsRepository } from "./hotel-info-requests.repository.js";

/** The answer for a correction that is not on the request. */
const NO_SUCH_CORRECTION = "No such correction on this request";

const isoOrNull = (at: Date | null): string | null => (at === null ? null : at.toISOString());

function toView(row: CorrectionRow): HotelInfoRequestCorrectionView {
  return {
    id: row.id,
    message: row.message,
    createdAt: row.createdAt.toISOString(),
    handledAt: isoOrNull(row.handledAt),
  };
}

/**
 * Staff mark a hotel's correction dealt with, or put it back to do (plan §4.6, TW-100; permission-matrix
 * §5.3, `hotels.info_requests.update`). A correction is most often sent after the merge, so the request's
 * status does not matter. Under the request's row lock; saying the same again changes nothing and is not
 * audited. The audit holds when it was dealt with, never the hotel's message.
 */
@Injectable()
export class HotelInfoRequestCorrectionsService {
  constructor(
    private readonly requests: HotelInfoRequestsRepository,
    private readonly corrections: HotelInfoRequestCorrectionsRepository,
    private readonly audit: AuditService,
  ) {}

  /**
   * `PATCH …/:id/corrections/:correctionId`.
   *
   * @example
   * await corrections.setHandled(requestId, correctionId, true, principal); // { …, handledAt: "2026-…" }
   */
  setHandled(
    requestId: string,
    correctionId: string,
    isHandled: boolean,
    principal: Principal,
  ): Promise<HotelInfoRequestCorrectionView> {
    return this.requests.transaction(async (tx) => {
      if (!(await this.requests.lockById(requestId, tx))) throw errors.notFound(NO_SUCH_REQUEST);
      const before = await this.corrections.findOnRequest(requestId, correctionId, tx);
      if (before === null) throw errors.notFound(NO_SUCH_CORRECTION);
      if ((before.handledAt !== null) === isHandled) return toView(before);
      const at = isHandled ? new Date() : null;
      const after = await this.corrections.setHandled(correctionId, at, staffId(principal), tx);
      await this.audit.record(
        {
          action: "update",
          entityType: "hotel_info_request_correction",
          entityId: correctionId,
          before: { requestId, handledAt: isoOrNull(before.handledAt) },
          after: { requestId, handledAt: isoOrNull(after.handledAt) },
        },
        tx,
      );
      return toView(after);
    });
  }
}
