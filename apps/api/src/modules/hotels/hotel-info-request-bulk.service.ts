import { Injectable } from "@nestjs/common";
import {
  AppError,
  type HotelInfoRequestBulkItem,
  type HotelInfoRequestBulkRefreshRequest,
  type HotelInfoRequestBulkRefreshResult,
} from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { HotelInfoRequestIssueService } from "./hotel-info-request-issue.service.js";
import {
  HotelInfoRequestRefreshRepository,
  type RefreshTarget,
} from "./hotel-info-request-refresh.repository.js";

/**
 * Bulk refresh requests (Slice 14, D-201; plan §4.2: seasonal updates get a new refresh request per
 * hotel, never a permanent link). Each hotel gets its own request through the one create path, so each
 * is checked under lock, audited and answered its link once, exactly as a single create; its recipient
 * is carried over from the hotel's latest request that had one, the address AMPM entered then. A hotel
 * that holds a live request, or is unknown or deleted, is skipped; one that fails is answered `failed`
 * and the rest go on.
 */
@Injectable()
export class HotelInfoRequestBulkService {
  constructor(
    private readonly issue: HotelInfoRequestIssueService,
    private readonly refresh: HotelInfoRequestRefreshRepository,
    private readonly logger: AppLogger,
  ) {}

  /** `POST /hotels-admin/info-requests/bulk`: one line per hotel, in the order asked. */
  async create(
    body: HotelInfoRequestBulkRefreshRequest,
    principal: Principal,
  ): Promise<HotelInfoRequestBulkRefreshResult> {
    const targets = await this.refresh.refreshTargets(body.hotelIds);
    const items: HotelInfoRequestBulkItem[] = [];
    for (const hotelId of body.hotelIds) {
      items.push(await this.one(hotelId, targets.get(hotelId), body.emailIt, principal));
    }
    return { items };
  }

  private async one(
    hotelId: string,
    target: RefreshTarget | undefined,
    emailIt: boolean,
    principal: Principal,
  ): Promise<HotelInfoRequestBulkItem> {
    if (target === undefined) return skipped(hotelId, null, "unknown_hotel", null);
    if (target.liveReference !== null) {
      return skipped(hotelId, target.name, "live_request", target.liveReference);
    }
    try {
      return await this.created(target, emailIt, principal);
    } catch (error) {
      if (error instanceof AppError && error.code === "conflict") {
        return skipped(hotelId, target.name, "live_request", null);
      }
      this.logger.warn("hotel_form.bulk_refresh_failed", { hotelId, error: String(error) });
      return skipped(hotelId, target.name, "failed", null);
    }
  }

  private async created(
    target: RefreshTarget,
    emailIt: boolean,
    principal: Principal,
  ): Promise<HotelInfoRequestBulkItem> {
    const { recipientEmail, recipientName } = target;
    const issued = await this.issue.create(
      {
        target: "existing",
        hotelId: target.id,
        kind: "refresh",
        emailIt: emailIt && recipientEmail !== null,
        isTest: false,
        ...(recipientEmail === null ? {} : { recipientEmail }),
        ...(recipientEmail === null || recipientName === null ? {} : { recipientName }),
      },
      principal,
    );
    return {
      hotelId: target.id,
      hotelName: target.name,
      outcome: "created",
      requestId: issued.request.id,
      reference: issued.request.reference,
      link: issued.link,
      email: issued.email,
      hasRecipient: recipientEmail !== null,
    };
  }
}

function skipped(
  hotelId: string,
  hotelName: string | null,
  reason: "live_request" | "unknown_hotel" | "failed",
  reference: string | null,
): HotelInfoRequestBulkItem {
  return { hotelId, hotelName, outcome: "skipped", reason, reference };
}
