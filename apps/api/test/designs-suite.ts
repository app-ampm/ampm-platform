import type {
  ClientApproval,
  DesignDetail,
  DesignListItem,
  DesignPicture,
  DesignVersion,
  StaffApproval,
} from "@ampm/core";
import sharp from "sharp";
import request from "supertest";
import { expect } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { startFunctions, type FunctionsSuite } from "./functions-suite.js";
import { WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

type Call = WeddingsSuite["call"];
type Method = Parameters<Call>[1];

export const PM = "local:pm";
export const SA = "local:admin";
const PICTURE = { mimeType: "image/jpeg", sizeBytes: 4 };

/** The functions suite with designs on its weddings, and a creative lead of its own. */
export interface DesignsSuite {
  readonly functions: FunctionsSuite;
  readonly suite: WeddingsSuite;
  /** The creative lead, on every wedding `wedding` makes. */
  readonly cd: Login;
  wedding(name: string): Promise<string>;
  /** One request to a wedding's designs, `path` being what follows `/designs`. */
  at(
    subject: string,
    method: Method,
    projectId: string,
    path?: string,
    body?: object,
  ): ReturnType<Call>;
  /** The same by one of the family, on their own pages. */
  own(
    who: Login,
    method: Method,
    projectId: string,
    path?: string,
    body?: object,
  ): ReturnType<Call>;
  /** How many notices of a kind somebody has in the app about a record. */
  heard(recipientId: string, templateKey: string, entityId: string): Promise<number>;
  /** What a request that must succeed answers with. */
  ok(sent: ReturnType<Call>): Promise<request.Response["body"]>;
  /** A design of the creative lead's, with nothing in it yet. */
  begin(projectId: string, title: string, extra?: object): Promise<DesignDetail>;
  one(projectId: string, designId: string, subject?: string): Promise<DesignDetail>;
  listed(projectId: string, subject?: string): Promise<DesignListItem[]>;
  /** The design with its next version begun. */
  version(projectId: string, designId: string, summary?: string): Promise<DesignDetail>;
  /** Writes a picture down on a version, and sends it unless told not to. */
  picture(
    projectId: string,
    at: { readonly designId: string; readonly versionId: string },
    extra?: object,
    isSent?: boolean,
  ): Promise<DesignPicture>;
  /** Sends bytes for a picture that was written down; a small JPEG unless given. */
  upload(subject: string, path: string, bytes?: Buffer): Promise<request.Response>;
  share(projectId: string, at: { designId: string; versionId: string }): ReturnType<Call>;
  /** A design whose next version is with the family, with one picture in it; the newest version of it. */
  shown(projectId: string, title: string): Promise<DesignDetail>;
  /** The next version of a design, with a picture, shown to the family. */
  shownAgain(projectId: string, designId: string): Promise<DesignDetail>;
  approver(name: string, ...projectIds: readonly string[]): Promise<Login>;
  answer(who: Login, approvalId: string | null, body: object): ReturnType<Call>;
  approval(id: string | null): Promise<StaffApproval>;
  familyReads(who: Login, approvalId: string | null): Promise<ClientApproval>;
}

/** The newest version of a design. */
export function newestOf({ versions }: DesignDetail): DesignVersion {
  const [version] = versions;
  if (!version) throw new Error("the design has no version");
  return version;
}

export const jpeg = (): Promise<Buffer> =>
  sharp({ create: { width: 48, height: 32, channels: 3, background: { r: 200, g: 120, b: 40 } } })
    .jpeg()
    .toBuffer();

/**
 * Starts the functions suite (`startFunctions`) with what the suites of a wedding's designs share (D-336).
 *
 * @example
 * let designs: DesignsSuite;
 * beforeAll(async () => (designs = await startDesigns("E2E-Designs")));
 */
export async function startDesigns(tag: string): Promise<DesignsSuite> {
  const functions = await startFunctions(tag);
  const { suite } = functions;
  const { call, prisma } = suite;
  const cd = await suite.staff("lead-cd", "creative");
  const ok: DesignsSuite["ok"] = async (sent) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const at: DesignsSuite["at"] = (subject, method, projectId, path = "", body) =>
    call(subject, method, `${WEDDINGS}/${projectId}/designs${path}`, body);
  const mine = (method: Method, projectId: string, path?: string, body?: object) =>
    ok(at(cd.subject, method, projectId, path, body));

  const begin: DesignsSuite["begin"] = (projectId, title, extra) =>
    mine("post", projectId, "", { title, category: "render", ownerUserId: cd.userId, ...extra });
  const version: DesignsSuite["version"] = (projectId, designId, summary) =>
    mine("post", projectId, `/${designId}/versions`, summary ? { summary } : {});
  const upload: DesignsSuite["upload"] = async (subject, path, bytes) => {
    const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
    return request(suite.app.getHttpServer())
      .post(`${WEDDINGS}/${path}/upload`)
      .set("authorization", `Bearer ${await adapter.mint(subject)}`)
      .set("content-type", "application/octet-stream")
      .send(bytes ?? (await jpeg()));
  };
  const picture: DesignsSuite["picture"] = async (projectId, where, extra, isSent = true) => {
    const path = `/${where.designId}/versions/${where.versionId}/pictures`;
    const added: DesignPicture = await mine("post", projectId, path, { ...PICTURE, ...extra });
    if (!isSent) return added;
    const res = await upload(cd.subject, `${projectId}/designs${path}/${added.id}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  const share: DesignsSuite["share"] = (projectId, { designId, versionId }) =>
    at(cd.subject, "post", projectId, `/${designId}/versions/${versionId}/share`, {});
  const shownAgain: DesignsSuite["shownAgain"] = async (projectId, designId) => {
    const where = { designId, versionId: newestOf(await version(projectId, designId)).id };
    await picture(projectId, where);
    return ok(share(projectId, where));
  };

  return {
    functions,
    suite,
    cd,
    at,
    own: ({ subject }, method, projectId, path = "", body) =>
      call(subject, method, `/projects/weddings/${projectId}/designs${path}`, body),
    heard: (recipientId, templateKey, entityId) =>
      prisma.notification.count({
        where: { recipientId, templateKey, entityId, channel: "in_app" },
      }),
    ok,
    begin,
    version,
    picture,
    upload,
    share,
    shownAgain,
    wedding: async (name) => {
      const projectId = await functions.wedding(name);
      const place = { userId: cd.userId, projectRole: "staff", status: "active" } as const;
      await prisma.projectMember.create({ data: { projectId, ...place } });
      return projectId;
    },
    one: (projectId, designId, subject = cd.subject) =>
      ok(at(subject, "get", projectId, `/${designId}`)),
    listed: async (projectId, subject = cd.subject) =>
      (await ok(at(subject, "get", projectId))).items,
    shown: async (projectId, title) => shownAgain(projectId, (await begin(projectId, title)).id),
    approver: async (name, ...projectIds) => {
      const login = await suite.family(name, ...projectIds);
      const { userId } = login;
      await prisma.projectMember.updateMany({ where: { userId }, data: { canApprove: true } });
      return login;
    },
    answer: ({ subject }, id, body) => call(subject, "post", `/approvals/${id}/decision`, body),
    approval: (id) => ok(call(SA, "get", `/approvals-admin/approvals/${id}`)),
    familyReads: ({ subject }, id) => ok(call(subject, "get", `/approvals/${id}`)),
  };
}
