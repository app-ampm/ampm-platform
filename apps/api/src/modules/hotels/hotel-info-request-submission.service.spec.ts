import { AppError, hotelFormRevisionAnswersOf, hotelInfoRequestSubmissionView } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import { staffPrincipal } from "../../policy/testing/staff-principal.js";
import type {
  HotelInfoRequestSubmissionRepository,
  SubmissionData,
} from "./hotel-info-request-submission.repository.js";
import {
  HotelInfoRequestSubmissionService,
  NO_SUBMISSION_YET,
} from "./hotel-info-request-submission.service.js";
import type { HotelInfoRequestsRepository, RequestRow } from "./hotel-info-requests.repository.js";
import { requestRow } from "./testing/info-request-fixtures.js";

/*
 * The read-only submission (plan §4.6, Slice 8b): the request must exist (404, as the detail answers),
 * the caller must hold the full view (403, because the submission is RESTRICTED-CONTACT), and the request
 * must have a submission (404). The 7.5 chip reads the submitter's revision-bound answer; the mobile chip
 * is set only when every contributor was verified by SMS.
 */

const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000000b1";
const PERSON_ID = "0192f1a0-0000-7000-8000-0000000000c1";

const answers = hotelFormRevisionAnswersOf({});

function data(over: Partial<SubmissionData> = {}): SubmissionData {
  return {
    revision: 1,
    submittedAt: new Date("2026-12-01T10:00:00.000Z"),
    answers,
    displayGranted: true,
    contributors: [
      { id: PERSON_ID, fullName: "Asha Rao", designation: "Sales", phoneVerifiedAt: null },
    ],
    corrections: [],
    ...over,
  };
}

function make(opts: { present?: boolean; submission?: SubmissionData | null } = {}) {
  const requests = {
    findById: vi.fn(async (): Promise<RequestRow | null> =>
      opts.present === false ? null : requestRow({ id: REQUEST_ID }),
    ),
  } as unknown as HotelInfoRequestsRepository;
  const submissions = {
    read: vi.fn(async (): Promise<SubmissionData | null> =>
      opts.submission === undefined ? data() : opts.submission,
    ),
  } as unknown as HotelInfoRequestSubmissionRepository;
  const service = new HotelInfoRequestSubmissionService(requests, submissions);
  return { service, requests, submissions };
}

describe("HotelInfoRequestSubmissionService", () => {
  it("reads the submission in the full model for the Hotel team", async () => {
    const { service } = make();
    const view = await service.read(REQUEST_ID, staffPrincipal(["HT"]));
    // It parses under the strict view: no RESTRICTED field leaks beyond the model.
    expect(hotelInfoRequestSubmissionView.parse(view)).toMatchObject({
      requestId: REQUEST_ID,
      revision: 1,
      photoPermission: "yes",
      mobileChecked: false,
      contributors: [{ id: PERSON_ID, mobileChecked: false }],
    });
  });

  it("sets the mobile chip only when every contributor was verified by SMS", async () => {
    const { service } = make({
      submission: data({
        contributors: [
          { id: PERSON_ID, fullName: "Asha", designation: "Sales", phoneVerifiedAt: new Date() },
        ],
      }),
    });
    expect((await service.read(REQUEST_ID, staffPrincipal(["HT"]))).mobileChecked).toBe(true);
  });

  it("reads a recorded No, and no consent as none", async () => {
    const no = make({ submission: data({ displayGranted: false }) });
    expect((await no.service.read(REQUEST_ID, staffPrincipal(["HT"]))).photoPermission).toBe("no");
    const none = make({ submission: data({ displayGranted: null }) });
    expect((await none.service.read(REQUEST_ID, staffPrincipal(["HT"]))).photoPermission).toBe(
      "none",
    );
  });

  it("refuses a reader without the full view (SM) with 403, before reading the submission", async () => {
    const { service, submissions } = make();
    const refused = await service.read(REQUEST_ID, staffPrincipal(["SM"])).catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(AppError);
    expect(refused).toMatchObject({ code: "forbidden" });
    expect(submissions.read).not.toHaveBeenCalled();
  });

  it("404 when the request does not exist", async () => {
    const { service } = make({ present: false });
    const refused = await service.read(REQUEST_ID, staffPrincipal(["HT"])).catch((e: unknown) => e);
    expect(refused).toMatchObject({ code: "not_found" });
  });

  it("404 when the request has no submission yet", async () => {
    const { service } = make({ submission: null });
    const refused = await service.read(REQUEST_ID, staffPrincipal(["HT"])).catch((e: unknown) => e);
    expect(refused).toMatchObject({ code: "not_found", message: NO_SUBMISSION_YET });
  });
});
