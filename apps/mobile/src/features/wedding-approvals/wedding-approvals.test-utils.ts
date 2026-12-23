import type {
  ApprovalCounts,
  KeyApprovalState,
  MeResponse,
  StaffApproval,
  WeddingProjectStaffView,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import {
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/* Test fixtures for what a wedding's family was asked, as the team reads it on 6 November 2026. */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000d${last.padStart(4, "0")}`;

export const ANANYA = { id: id("c1"), name: "Ananya Sharma" };
export const KABIR = { id: id("c2"), name: "Kabir Malhotra" };
const NEITHER = [
  { ...ANANYA, hasAnswered: false },
  { ...KABIR, hasAnswered: false },
];

/** Asked four days ago, to answer by the 20th: time for a call. */
export const PALACE: StaffApproval = {
  id: id("1"),
  recordType: "hotel_proposal",
  recordId: id("91"),
  title: "Raj Niwas Palace",
  hotel: { id: id("71"), place: "Udaipur" },
  pictureUrl: null,
  amount: null,
  opens: { entityType: "hotel_enquiry", entityId: id("81") },
  versionNumber: 3,
  status: "submitted",
  requestedBy: { id: id("d1"), name: "Ishaan Sethi" },
  requestedAt: "2026-11-02T06:30:00.000Z",
  answerBy: "2026-11-20",
  requiredDecisions: 1,
  decidedAt: null,
  replacedBy: null,
  wedding: { id: WEDDING_ID, name: "Ananya & Kabir", code: "AMPM-2026-001" },
  remindedAt: null,
  answers: [],
  approvers: NEITHER,
};

type StaffAnswer = StaffApproval["answers"][number];

export const answered = (over: Partial<StaffAnswer> = {}): StaffAnswer => ({
  id: id("e1"),
  approver: ANANYA,
  decision: "approved",
  comment: null,
  decidedAt: "2026-11-05T06:30:00.000Z",
  recordedByAmpm: false,
  recordedBy: null,
  evidenceDocumentId: null,
  ...over,
});

/** Asked yesterday; both must say yes, and Ananya has. */
export const RETREAT: StaffApproval = {
  ...PALACE,
  id: id("2"),
  recordId: id("92"),
  title: "Bagh Mahal Retreat",
  versionNumber: 1,
  requestedAt: "2026-11-05T06:30:00.000Z",
  answerBy: "2026-11-25",
  requiredDecisions: 2,
  answers: [answered()],
  approvers: [
    { ...ANANYA, hasAnswered: true },
    { ...KABIR, hasAnswered: false },
  ],
};

/** One that Kabir settled on a call, with the message that shows it. */
export const AGREED: StaffApproval = {
  ...PALACE,
  id: id("3"),
  recordId: id("93"),
  title: "Gulmohar House",
  versionNumber: 2,
  status: "approved",
  decidedAt: "2026-11-05T06:30:00.000Z",
  answers: [
    answered({
      approver: KABIR,
      comment: "On a call, 5 Nov at noon",
      recordedByAmpm: true,
      recordedBy: { id: id("d2"), name: "Priya Manager" },
      evidenceDocumentId: id("f1"),
    }),
  ],
};

/** One that Ananya asked to change. */
export const TO_CHANGE: StaffApproval = {
  ...PALACE,
  id: id("4"),
  recordId: id("94"),
  title: "Haveli Suryagarh",
  opens: { entityType: "hotel_enquiry", entityId: id("84") },
  versionNumber: 1,
  status: "revision_requested",
  decidedAt: "2026-11-05T06:30:00.000Z",
  answers: [answered({ decision: "revision_requested", comment: "Sixty rooms, please" })],
};

/** A vendor's price, asked and answered on the vendor's own page of the wedding (D-332). */
export const VENDOR_PRICE: StaffApproval = {
  ...TO_CHANGE,
  id: id("5"),
  recordType: "vendor_proposal",
  recordId: id("95"),
  title: "Second Shutter: Photography",
  hotel: null,
  amount: { minor: 25_000_000, currency: "INR" },
  opens: { entityType: "vendor_assignment", entityId: id("85") },
  answers: [answered({ decision: "revision_requested", comment: "Without the album" })],
};

export const APPROVALS_PATH = "/approvals-admin/approvals";
export const STANDING_PATH = `/approvals-admin/weddings/${WEDDING_ID}`;

interface TrackerAnswers {
  /** Where the one kind of key approval stands; waiting unless told otherwise. */
  readonly key?: KeyApprovalState | undefined;
  readonly wedding?: WeddingProjectStaffView | undefined;
  readonly routes?: Readonly<Record<string, Route>> | undefined;
}

/** The API of a wedding whose family was asked these, each list by what it asks for. */
export function trackerApi(
  me: MeResponse,
  approvals: readonly StaffApproval[],
  { key = "waiting", wedding = weddingFixture(), routes = {} }: TrackerAnswers = {},
): WeddingsApi {
  const waiting = approvals.filter(({ status }) => status === "submitted");
  const decided = approvals.filter(({ status }) => status !== "submitted");
  const count = (status: StaffApproval["status"]) =>
    decided.filter((approval) => approval.status === status).length;
  const counts: ApprovalCounts = {
    waiting: waiting.length,
    approved: count("approved"),
    changesAsked: count("revision_requested"),
    declined: count("rejected"),
  };
  const api = weddingsApi(me, {
    [`/projects-admin/weddings/${WEDDING_ID}`]: () => ok(wedding),
    [STANDING_PATH]: () => ok({ counts, keys: [{ recordType: "hotel_proposal", state: key }] }),
    ...routes,
  });
  const listed = (state: string | null) =>
    ({ waiting, decided })[state ?? ""] ?? [...waiting, ...decided];
  return {
    sent: api.sent,
    fetch: (input, init) => {
      const { pathname, searchParams } = new URL(String(input));
      if (pathname !== APPROVALS_PATH) return api.fetch(input, init);
      return Promise.resolve(ok({ items: listed(searchParams.get("state")), nextCursor: null }));
    },
  };
}
