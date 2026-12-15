import { Injectable } from "@nestjs/common";
import {
  errors,
  hotelFormRevisionAnswers,
  type HotelFormPhotoPermission,
  type HotelInfoRequestSubmissionView,
} from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { readsFullInfoRequests } from "./hotel-audience.js";
import { NO_SUCH_REQUEST } from "./hotel-info-request-reader.js";
import {
  HotelInfoRequestSubmissionRepository,
  type SubmissionData,
} from "./hotel-info-request-submission.repository.js";
import { HotelInfoRequestsRepository } from "./hotel-info-requests.repository.js";

/** A request that has not been submitted has no submission to read. */
export const NO_SUBMISSION_YET = "This request has no submission yet";
/** The submission is RESTRICTED-CONTACT: only a holder of the full view may read it. */
export const SUBMISSION_FORBIDDEN =
  "The submission is open to the Super Admin and the Hotel team only";

/**
 * Reads a submitted request for the staff review (plan §4.6, TW-100, Slice 8b): the read-only submission,
 * in one model for the audience that may see it. The request must exist (else 404, as the detail answers),
 * the caller must hold the full view (else 403, because the submission is RESTRICTED-CONTACT), and the
 * request must have a submission (else 404). The merge is Slice 10; this only reads.
 */
@Injectable()
export class HotelInfoRequestSubmissionService {
  constructor(
    private readonly requests: HotelInfoRequestsRepository,
    private readonly submissions: HotelInfoRequestSubmissionRepository,
  ) {}

  async read(id: string, principal: Principal): Promise<HotelInfoRequestSubmissionView> {
    const row = await this.requests.findById(id);
    if (row === null) throw errors.notFound(NO_SUCH_REQUEST);
    if (!readsFullInfoRequests(principal)) throw errors.forbidden(SUBMISSION_FORBIDDEN);
    const data = await this.submissions.read(id);
    if (data === null) throw errors.notFound(NO_SUBMISSION_YET);
    return toSubmissionView(id, data);
  }
}

function toSubmissionView(requestId: string, data: SubmissionData): HotelInfoRequestSubmissionView {
  const contributors = data.contributors.map((person) => ({
    id: person.id,
    fullName: person.fullName,
    designation: person.designation,
    mobileChecked: person.phoneVerifiedAt !== null,
  }));
  return {
    requestId,
    revision: data.revision,
    submittedAt: data.submittedAt.toISOString(),
    answers: hotelFormRevisionAnswers.parse(data.answers),
    photoPermission: photoPermissionFrom(data.displayGranted),
    mobileChecked: contributors.length > 0 && contributors.every((person) => person.mobileChecked),
    contributors,
    corrections: data.corrections.map((correction) => ({
      id: correction.id,
      message: correction.message,
      createdAt: correction.createdAt.toISOString(),
      handledAt: correction.handledAt === null ? null : correction.handledAt.toISOString(),
    })),
  };
}

/** The submitter's 7.5 as the chip reads it: `none` when they recorded none. */
function photoPermissionFrom(granted: boolean | null): HotelFormPhotoPermission {
  if (granted === null) return "none";
  return granted ? "yes" : "no";
}
