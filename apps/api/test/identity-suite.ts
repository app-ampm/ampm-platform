import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { addDays, indiaDay, type OpenedIdentityDocument } from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { jpeg } from "./designs-suite.js";
import { NOBODY } from "./functions-suite.js";
import { startRooming, type RoomingSuite } from "./rooming-suite.js";
import type { Login } from "./weddings-suite.js";

type Response = ReturnType<RoomingSuite["on"]>;

export const SA = "local:admin";
export const PM = "local:pm";

/** Today by the calendar in India, by which a guest checks in and a document runs out. */
export const TODAY = indiaDay(new Date());

/** What is said of a synthetic passport. */
export const PASSPORT = {
  kind: "passport",
  otherName: null,
  reference: "a123",
  issuingCountry: "India",
  expiresOn: addDays(TODAY, 400),
  hasConsent: true,
};

/** A wedding that asks for identity documents, with a household of two and one of the team who opens them. */
export interface IdentityScene {
  readonly id: string;
  readonly homeId: string;
  readonly guestIds: readonly string[];
  /** The first of the household. */
  readonly guestId: string;
  listed(subject: string): Response;
  start(subject: string, body?: object, guestId?: string): Response;
  /** Sends a document's file; a small picture unless told otherwise. */
  attach(subject: string, id: string, bytes?: Buffer, projectId?: string): Response;
  open(subject: string, id: string, reason?: string | null, projectId?: string): Response;
  /** Lets one of the team open them, or no longer, as the Super Admin unless told otherwise. */
  allow(userId: string, isAllowed?: boolean, subject?: string): Response;
  /** Whether the wedding asks, as the Super Admin unless told otherwise. */
  asks(asksIdentity?: boolean, subject?: string): Response;
  /** One the team took for a guest, with its picture; answers its id. */
  kept(guestId?: string, said?: object): Promise<string>;
  /** Puts one guest in a room of their own, from this day. */
  sleeps(guestId: string, day: string): Promise<void>;
}

export interface IdentitySuite {
  readonly rooming: RoomingSuite;
  /** On the RSVP team of every scene, and let open identity documents there. */
  readonly given: Login;
  /** Every file in the restricted store, and every one in the ordinary store, by its path. */
  files(): Promise<{ readonly restricted: string[]; readonly ordinary: string[] }>;
  scene(): Promise<IdentityScene>;
  /** Follows an opened document's link, as whoever holds it. */
  follow(opened: OpenedIdentityDocument): request.Test;
  /** The openings written down of one, the oldest first. */
  reads(
    id: string,
  ): Promise<{ actorUserId: string | null; projectId: string | null; afterJson: unknown }[]>;
  close(): Promise<void>;
}

async function filesIn(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((e) => join(e.parentPath, e.name));
}

/**
 * Starts the rooming suite (`startRooming`) with a restricted store of its own, and what the suites of identity
 * documents share. Every person and picture in it is invented.
 *
 * @example
 * let identity: IdentitySuite;
 * beforeAll(async () => (identity = await startIdentity("E2E-Identity")));
 */
export async function startIdentity(tag: string): Promise<IdentitySuite> {
  const restricted = await mkdtemp(join(tmpdir(), "ampm-restricted-"));
  const ordinary = await mkdtemp(join(tmpdir(), "ampm-ordinary-"));
  process.env["STORAGE_LOCAL_DIR"] = ordinary;
  process.env["RESTRICTED_STORE_DIR"] = restricted;
  process.env["RESTRICTED_STORE_KEY"] = Buffer.alloc(32, 5).toString("base64");
  const rooming = await startRooming(tag);
  const { prisma, app } = rooming.suite;
  const given = await rooming.suite.staff("trusted", "rsvp_team");
  const picture = await jpeg();
  let number = 0;

  return {
    rooming,
    given,
    files: async () => ({
      restricted: await filesIn(restricted),
      ordinary: await filesIn(ordinary),
    }),
    scene: async () => {
      number += 1;
      const wedding = await rooming.hosted(`Identity ${number}`);
      const place = { userId: given.userId, projectRole: "staff", status: "active" } as const;
      await prisma.projectMember.create({ data: { projectId: wedding.id, ...place } });
      const home = await rooming.coming(wedding, `Bose ${number}`, ["Asha", "Ravi"]);
      const scene = sceneOf({ rooming, given, picture }, wedding.id, home);
      expect((await scene.asks()).status).toBe(200);
      expect((await scene.allow(given.userId)).status).toBe(200);
      return scene;
    },
    follow: ({ link }) => request(app.getHttpServer()).get(link.url),
    reads: (id) =>
      prisma.auditEvent.findMany({
        where: { entityType: "identity_document", entityId: id, action: "restricted_read" },
        orderBy: { occurredAt: "asc" },
        select: { actorUserId: true, projectId: true, afterJson: true },
      }),
    close: async () => {
      await rooming.suite.close();
      delete process.env["RESTRICTED_STORE_DIR"];
      delete process.env["RESTRICTED_STORE_KEY"];
      await rm(restricted, { recursive: true, force: true });
      await rm(ordinary, { recursive: true, force: true });
    },
  };
}

interface SceneOf {
  readonly rooming: RoomingSuite;
  readonly given: Login;
  readonly picture: Buffer;
}

function sceneOf(
  { rooming, given, picture }: SceneOf,
  id: string,
  home: { readonly id: string; readonly guestIds: readonly string[] },
): IdentityScene {
  const { on } = rooming;
  const [guestId = NOBODY] = home.guestIds;
  const start: IdentityScene["start"] = (subject, body = PASSPORT, whose = guestId) =>
    on(subject, "post", id, `/guests/${whose}/identity-documents`, body);
  const attach: IdentityScene["attach"] = async (
    subject,
    documentId,
    bytes = picture,
    projectId = id,
  ) => {
    const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
    return request(rooming.suite.app.getHttpServer())
      .post(`/projects-admin/weddings/${projectId}/identity-documents/${documentId}/file`)
      .set("authorization", `Bearer ${await adapter.mint(subject)}`)
      .set("content-type", "application/octet-stream")
      .send(bytes);
  };
  return {
    ...{ id, homeId: home.id, guestIds: home.guestIds, guestId, start, attach },
    listed: (subject) => on(subject, "get", id, `/households/${home.id}/identity-documents`),
    open: (subject, documentId, reason = null, projectId = id) =>
      on(subject, "post", projectId, `/identity-documents/${documentId}/open`, { reason }),
    allow: (userId, isAllowed = true, subject = SA) =>
      on(subject, "put", id, `/team/${userId}/identity`, { isAllowed }),
    asks: async (asksIdentity = true, subject = SA) => {
      const { data } = (await on(SA, "get", id, "/guest-settings")).body;
      const { canAskIdentity: _can, ...settings } = data;
      return on(subject, "put", id, "/guest-settings", { ...settings, asksIdentity });
    },
    kept: async (whose = guestId, said = PASSPORT) => {
      const started = await start(given.subject, said, whose);
      expect(started.status, JSON.stringify(started.body)).toBe(201);
      const documentId: string = started.body.data.id;
      expect((await attach(given.subject, documentId)).status).toBe(201);
      return documentId;
    },
    sleeps: async (whose, day) => {
      const { prisma } = rooming.suite;
      const occupants = { some: { guestId: whose } };
      if ((await prisma.roomAllocation.count({ where: { occupants } })) === 0) {
        const [room] = await rooming.rooms(id, ["101"]);
        const people = { guestIds: [whose] };
        const path = `/${room?.id}/people`;
        const res = await rooming.board(rooming.rsvp.subject, "put", id, path, people);
        expect(res.status, JSON.stringify(res.body)).toBe(200);
      }
      const data = { checkInDate: new Date(day), checkOutDate: new Date(addDays(day, 2)) };
      await prisma.roomAllocation.updateMany({ where: { occupants }, data });
    },
  };
}
