import type { DocumentLinkView, FamilyFile, WeddingFile } from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { PAPER } from "./contracts-suite.js";
import { WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

type Answer = Promise<request.Response>;

/** What the suites of a wedding's files do, on whichever suite they started. */
export interface WeddingFilesCalls {
  /** The team's list, as one of them reads it. */
  list(subject: string, projectId: string): Promise<WeddingFile[]>;
  /** Sends the team's file: a floor plan unless told otherwise. */
  tryAdd(subject: string, projectId: string, query?: Record<string, string>): Answer;
  /** The same, answered with the file it added. */
  add(subject: string, projectId: string, query?: Record<string, string>): Promise<WeddingFile>;
  /** One change of one file: "share", "take-back". */
  move(subject: string, projectId: string, fileId: string, what: string): Answer;
  link(subject: string, projectId: string, fileId: string): Answer;
  theirs(who: Login, projectId: string): Promise<FamilyFile[]>;
  tryTheirAdd(
    subject: string,
    projectId: string,
    query?: Record<string, string>,
    bytes?: Buffer,
  ): Answer;
  theirLink(subject: string, projectId: string, fileId: string): Answer;
  /** What a link answers, its bytes as a buffer. */
  open(link: DocumentLinkView): Answer;
}

/**
 * What the suites of a wedding's files share (D-339), on a suite that is running.
 *
 * @example
 * const files = weddingFilesOn(payments.suite);
 * const plan = await files.add("local:pm", projectId, { title: "Where everyone sits" });
 */
export function weddingFilesOn({ app, call }: WeddingsSuite): WeddingFilesCalls {
  const send = async (
    subject: string,
    path: string,
    query: Record<string, string>,
    bytes: Buffer = PAPER,
  ) => {
    const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
    return request(app.getHttpServer())
      .post(path)
      .query(query)
      .set("authorization", `Bearer ${await adapter.mint(subject)}`)
      .set("content-type", "application/octet-stream")
      .send(bytes);
  };
  const itemsOf = async <T>(sent: Answer): Promise<T[]> => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data.items as T[];
  };
  const teams = (projectId: string) => `${WEDDINGS}/${projectId}/files`;
  const familys = (projectId: string) => `/projects/weddings/${projectId}/files`;
  const tryAdd: WeddingFilesCalls["tryAdd"] = (subject, projectId, query) =>
    send(subject, teams(projectId), { type: "floor_plan", title: "Where everyone sits", ...query });

  return {
    list: (subject, projectId) => itemsOf(call(subject, "get", teams(projectId))),
    tryAdd,
    add: async (subject, projectId, query) => {
      const [newest] = await itemsOf<WeddingFile>(tryAdd(subject, projectId, query));
      if (!newest) throw new Error("the file was not added");
      return newest;
    },
    move: (subject, projectId, fileId, what) =>
      call(subject, "post", `${teams(projectId)}/${fileId}/${what}`),
    link: (subject, projectId, fileId) =>
      call(subject, "post", `${teams(projectId)}/${fileId}/link`),
    theirs: ({ subject }, projectId) => itemsOf(call(subject, "get", familys(projectId))),
    tryTheirAdd: (subject, projectId, query, bytes) =>
      send(
        subject,
        familys(projectId),
        { type: "guest_list", title: "Our guests", ...query },
        bytes,
      ),
    theirLink: (subject, projectId, fileId) =>
      call(subject, "post", `${familys(projectId)}/${fileId}/link`),
    open: ({ url }) =>
      request(app.getHttpServer())
        .get(url)
        .buffer()
        .parse((res, done) => {
          const parts: Buffer[] = [];
          res.on("data", (part: Buffer) => parts.push(part));
          res.on("end", () => done(null, Buffer.concat(parts)));
        }),
  };
}
