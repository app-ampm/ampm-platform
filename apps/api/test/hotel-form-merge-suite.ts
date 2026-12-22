import type { HotelMergeItem, HotelMergePreview, HotelReviewDraft } from "@ampm/core";
import request from "supertest";

import type { FormSuite } from "./hotel-form-suite.js";
import type { Role } from "./hotel-info-requests-suite.js";

/*
 * The review's staff routes for its e2e suites (D-198, D-200): claim, preview, the review draft, Apply,
 * Reopen, Reject, the submission and a file's link, and a draft that decides every open item the way a test reviewer would.
 */

/** The merge routes of a request, as a role. */
export function mergeCalls(suite: () => FormSuite) {
  const http = () => request(suite().app.getHttpServer());
  const as = (role: Role) => suite().bearer[role];
  const base = (id: string) => `/hotels-admin/info-requests/${id}`;
  return {
    claim: (role: Role, id: string) =>
      http()
        .post(`${base(id)}/claim`)
        .set("Authorization", as(role)),
    preview: (role: Role, id: string) =>
      http()
        .post(`${base(id)}/merge-preview`)
        .set("Authorization", as(role)),
    saveDraft: (role: Role, id: string, body: object) =>
      http()
        .put(`${base(id)}/review-draft`)
        .set("Authorization", as(role))
        .send(body),
    merge: (role: Role, id: string, body: object) =>
      http()
        .post(`${base(id)}/merge`)
        .set("Authorization", as(role))
        .send(body),
    reopen: (role: Role, id: string, body?: object) =>
      http()
        .post(`${base(id)}/reopen`)
        .set("Authorization", as(role))
        .send(body),
    requestChanges: (role: Role, id: string, note: string) =>
      http()
        .post(`${base(id)}/request-changes`)
        .set("Authorization", as(role))
        .send({ note }),
    reject: (role: Role, id: string, reason: string) =>
      http()
        .post(`${base(id)}/reject`)
        .set("Authorization", as(role))
        .send({ reason }),
    submission: (role: Role, id: string) =>
      http()
        .get(`${base(id)}/submission`)
        .set("Authorization", as(role)),
    fileLink: (role: Role, id: string, fileId: string) =>
      http()
        .post(`${base(id)}/files/${fileId}/link`)
        .set("Authorization", as(role)),
  };
}

/** A hotel's row routes after a merge (D-200), as the Hotel team: Retire, and a photo's row. */
export function rowCalls(suite: () => FormSuite) {
  const http = () => request(suite().app.getHttpServer());
  const base = (hotelId: string) => `/hotels-admin/hotels/${hotelId}`;
  return {
    retire: (hotelId: string, kind: "rooms" | "venues", id: string) =>
      http()
        .post(`${base(hotelId)}/${kind}/${id}/retire`)
        .set("Authorization", suite().bearer.ht),
    subject: (hotelId: string, mediaId: string, body: object) =>
      http()
        .patch(`${base(hotelId)}/media/${mediaId}/subject`)
        .set("Authorization", suite().bearer.ht)
        .send(body),
  };
}

/** The option a test reviewer picks for an undecided item. */
function pick(item: HotelMergeItem): HotelMergeItem["options"][number] | undefined {
  return (["take", "create", "adopt"] as const).find((option) => item.options.includes(option));
}

/**
 * A draft deciding every undecided item, the first new contact made primary; `decisions` in `extra`
 * replace the picked ones by key.
 */
export function decideAll(
  preview: HotelMergePreview,
  extra: Partial<HotelReviewDraft> = {},
): HotelReviewDraft {
  const decisions: HotelReviewDraft["decisions"] = {};
  const isNew = preview.hotelId === null;
  const open = preview.items.filter(
    (entry) => entry.resolved === null || (isNew && entry.kind === "contact"),
  );
  for (const item of open) {
    const decision = item.resolved ?? pick(item);
    if (decision === undefined) continue;
    const isPrimary = item.kind === "contact" && decision === "create" && isNew;
    decisions[item.key] = { decision, valueHash: item.valueHash, makePrimary: isPrimary || null };
  }
  return { verify: ["profile"], ...extra, decisions: { ...decisions, ...extra.decisions } };
}

/**
 * Saves a draft deciding every open item over the preview's version and answers the preview it returns.
 *
 * @example
 * const preview = await decider(() => suite)(requestId, { verify: ["rooms"] });
 */
export function decider(suite: () => FormSuite) {
  const calls = mergeCalls(suite);
  return async (
    id: string,
    extra:
      Partial<HotelReviewDraft> | ((preview: HotelMergePreview) => Partial<HotelReviewDraft>) = {},
  ): Promise<HotelMergePreview> => {
    const before: HotelMergePreview = (await calls.preview("ht", id).expect(200)).body.data;
    const chosen = typeof extra === "function" ? extra(before) : extra;
    const body = { baseVersion: before.reviewVersion, draft: decideAll(before, chosen) };
    return (await calls.saveDraft("ht", id, body).expect(200)).body.data;
  };
}
