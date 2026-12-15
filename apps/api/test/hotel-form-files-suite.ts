import request from "supertest";

import { freshIp, type FormSuite } from "./hotel-form-suite.js";

/*
 * The hotel form's file routes for its e2e suites (D-197 §3); hotel-form-files-cleanup.ts removes what
 * they keep.
 */

/** A file's register body: a fact sheet PDF unless told otherwise. */
export function fileRegistration(id: string, bytes: Buffer, overrides: object = {}) {
  return {
    id,
    slot: "fact_sheet",
    rowId: null,
    name: "e2e-fact-sheet.pdf",
    sizeBytes: bytes.length,
    type: "application/pdf",
    replacesFileId: null,
    ...overrides,
  };
}

/** The form's file routes, each from a fresh network unless told which. */
export function fileCalls(suite: () => FormSuite) {
  const http = () => request(suite().app.getHttpServer());
  const as = (token: string) => `Bearer ${token}`;
  return {
    register: (token: string, body: object, ip = freshIp()) =>
      http()
        .post("/hotel-form/files")
        .set("X-Forwarded-For", ip)
        .set("Authorization", as(token))
        .send(body),
    send: (token: string, fileId: string, bytes: Buffer, ip = freshIp()) =>
      http()
        .post(`/hotel-form/files/${fileId}/content`)
        .set("X-Forwarded-For", ip)
        .set("Authorization", as(token))
        .set("Content-Type", "application/octet-stream")
        .send(bytes),
    update: (token: string, fileId: string, body: object, ip = freshIp()) =>
      http()
        .patch(`/hotel-form/files/${fileId}`)
        .set("X-Forwarded-For", ip)
        .set("Authorization", as(token))
        .send(body),
    remove: (token: string, fileId: string, ip = freshIp()) =>
      http()
        .delete(`/hotel-form/files/${fileId}`)
        .set("X-Forwarded-For", ip)
        .set("Authorization", as(token)),
  };
}
