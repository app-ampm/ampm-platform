import type { DesignPicture } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { jpeg, newestOf, PM, startDesigns, type DesignsSuite } from "./designs-suite.js";
import { auditsOf, messageOf } from "./functions-suite.js";

const PICTURE = { mimeType: "image/jpeg", sizeBytes: 4 };
/** A GIF: a picture, and one no smaller size is made of. */
const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

/** The pictures of a design's version: what is shown is what AMPM keeps (AC-09.1, AC-20.2, GP-20, D-336). */
describe("Pictures of a design (e2e)", () => {
  let designs: DesignsSuite;
  let id: string;

  beforeAll(async () => {
    designs = await startDesigns("E2E-DesignPictures");
    id = await designs.wedding("Pictures");
    await designs.approver("pictures-k", id);
  });
  afterAll(async () => designs.suite.close());

  const draft = async (title: string) => {
    const { id: designId } = await designs.begin(id, title);
    const versionId = newestOf(await designs.version(id, designId)).id;
    return { designId, versionId, path: `/${designId}/versions/${versionId}/pictures` };
  };
  const send = (method: "post" | "patch" | "delete", path: string, body?: object) =>
    designs.at(designs.cd.subject, method, id, path, body);
  const upload = (path: string, bytes?: Buffer) =>
    designs.upload(designs.cd.subject, `${id}/designs${path}`, bytes);
  const statusOf = async (designId: string) => newestOf(await designs.one(id, designId)).status;

  it("keeps a picture in the order it came, with its caption, and opens it by a short link", async () => {
    const at = await draft("In order");
    const first = await designs.picture(id, at, { caption: "From the dance floor" });
    const second = await designs.picture(id, at, { caption: "Close" });
    expect(first).toMatchObject({ scanStatus: "clean", rightsStatus: "owned" });
    const { pictures } = newestOf(await designs.one(id, at.designId));
    expect(pictures.map(({ caption }) => caption)).toEqual(["From the dance floor", "Close"]);
    const link = await request(designs.suite.app.getHttpServer()).get(pictures[0]?.webUrl ?? "");
    expect(link.status).toBe(200);

    const changed = await designs.ok(
      send("patch", `${at.path}/${second.id}`, { caption: "The swing" }),
    );
    expect(changed).toMatchObject({ id: second.id, caption: "The swing" });
    await designs.ok(send("delete", `${at.path}/${first.id}`));
    const left = newestOf(await designs.one(id, at.designId)).pictures;
    expect(left.map(({ caption }) => caption)).toEqual(["The swing"]);
    const audits = await auditsOf(designs.suite, first.id);
    expect(audits.map(({ action }) => action)).toEqual(["create", "update", "delete"]);
  });

  it("takes a picture's file once, however it is sent", async () => {
    const at = await draft("Once");
    const added = await designs.picture(id, at, {}, false);
    const path = `${at.path}/${added.id}`;
    const both = await Promise.all([upload(path), upload(path)]);
    expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await upload(path)).status).toBe(409);
  });

  it("refuses a file that is no picture it can show", async () => {
    const at = await draft("Refused");
    const added = await designs.picture(id, at, {}, false);
    for (const bytes of [GIF, Buffer.from("%PDF-1.4\n%%EOF\n")]) {
      expect((await upload(`${at.path}/${added.id}`, bytes)).status).toBe(415);
    }
    // Still on its way, so the version can't go to the family with it.
    const refused = await designs.share(id, at);
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toContain("still on its way");
    await designs.ok(send("delete", `${at.path}/${added.id}`));
    expect(messageOf(await designs.share(id, at))).toBe("Add at least one picture first");
    expect(await statusOf(at.designId)).toBe("draft");
  });

  it("GP-20: shows the family no picture AMPM may not use", async () => {
    const at = await draft("Rights");
    const picture = await designs.picture(id, at, { rightsStatus: "consent_required" });
    const refused = await designs.share(id, at);
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toContain("AMPM may use");
    const cleared = { rightsStatus: "consent_obtained" };
    await designs.ok(send("patch", `${at.path}/${picture.id}`, cleared));
    expect((await designs.share(id, at)).status).toBe(200);
    const row = await designs.suite.prisma.mediaAsset.findUniqueOrThrow({
      where: { id: picture.id },
    });
    expect(row.visibility).toBe("client");
  });

  it("keeps twelve pictures in a version, and no more", async () => {
    const at = await draft("Twelve");
    for (let count = 0; count < 12; count += 1) await designs.picture(id, at, {}, false);
    expect((await send("post", at.path, PICTURE)).status).toBe(409);
  });

  it("lets the Project Manager add one, and nobody reach one through another version", async () => {
    const at = await draft("The manager's");
    const other = await draft("Somebody else's");
    const added: DesignPicture = await designs.ok(designs.at(PM, "post", id, at.path, PICTURE));
    const sent = await designs.upload(PM, `${id}/designs${at.path}/${added.id}`, await jpeg());
    expect(sent.status).toBe(200);
    const wrong = `${other.path}/${added.id}`;
    const refused = await Promise.all([
      send("patch", wrong, { caption: "Mine" }),
      send("delete", wrong),
      upload(wrong),
    ]);
    expect(refused.map(({ status }) => status)).toEqual([404, 404, 404]);
  });

  it("never leaves the family a version with a picture that came after", async () => {
    const at = await draft("Racing");
    await designs.picture(id, at);
    const late = await designs.picture(id, at, {}, false);
    const [shared] = await Promise.all([
      designs.share(id, at),
      upload(`${at.path}/${late.id}`),
      send("post", at.path, PICTURE),
    ]);
    const { status, pictures } = newestOf(await designs.one(id, at.designId));
    if (shared.status === 200) {
      expect(status).toBe("shared");
      expect(pictures.every(({ scanStatus }) => scanStatus === "clean")).toBe(true);
    } else {
      expect([shared.status, status]).toEqual([409, "draft"]);
    }
  });
});
