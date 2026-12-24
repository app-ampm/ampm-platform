import type {
  InvitationDetail,
  InvitationListItem,
  InvitationVersion,
  InvitationWords,
  TeamPicture,
} from "@ampm/core";
import { expect } from "vitest";

import { startDesigns, type DesignsSuite } from "./designs-suite.js";
import { WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

type Call = WeddingsSuite["call"];
type Method = Parameters<Call>[1];

export const EVERYONE: InvitationWords = [{ side: "both", text: "Come and dance with us" }];
export const EACH_SIDE: InvitationWords = [
  { side: "bride", text: "Meera and Rohan invite you" },
  { side: "groom", text: "Anita and Kabir invite you" },
];

/** One version of one invitation. */
interface VersionAt {
  readonly invitationId: string;
  readonly versionId: string;
}

/** The designs suite with invitations on its weddings. */
export interface InvitationsSuite {
  readonly designs: DesignsSuite;
  /** One request to a wedding's invitations, `path` being what follows `/invitations`. */
  at(
    subject: string,
    method: Method,
    projectId: string,
    path?: string,
    body?: object,
  ): ReturnType<Call>;
  /** The same by one of the family, on their own pages. */
  own(who: Login, projectId: string, path?: string): ReturnType<Call>;
  /** An invitation of the creative lead's, with nothing in it yet. */
  begin(projectId: string, title: string, extra?: object): Promise<InvitationDetail>;
  one(projectId: string, invitationId: string, subject?: string): Promise<InvitationDetail>;
  listed(projectId: string): Promise<InvitationListItem[]>;
  /** The invitation with its next version begun. */
  version(projectId: string, invitationId: string, body?: object): Promise<InvitationDetail>;
  /** Writes a picture down on a version, and sends it. */
  picture(projectId: string, at: VersionAt, caption?: string): Promise<TeamPicture>;
  share(projectId: string, at: VersionAt): ReturnType<Call>;
  /** The next version of an invitation, shown to the family with these words. */
  shownAgain(
    projectId: string,
    invitationId: string,
    words?: InvitationWords,
  ): Promise<InvitationDetail>;
  /** An invitation whose first version is with the family. */
  shown(projectId: string, title: string, words?: InvitationWords): Promise<InvitationDetail>;
}

/** The newest version of an invitation. */
export function newestOf({ versions }: InvitationDetail): InvitationVersion {
  const [version] = versions;
  if (!version) throw new Error("the invitation has no version");
  return version;
}

/**
 * Starts the designs suite (`startDesigns`) with what the suites of a wedding's invitations share (D-338).
 *
 * @example
 * let invitations: InvitationsSuite;
 * beforeAll(async () => (invitations = await startInvitations("E2E-Invitations")));
 */
export async function startInvitations(tag: string): Promise<InvitationsSuite> {
  const designs = await startDesigns(tag);
  const { suite, cd, ok } = designs;
  const at: InvitationsSuite["at"] = (subject, method, projectId, path = "", body) =>
    suite.call(subject, method, `${WEDDINGS}/${projectId}/invitations${path}`, body);
  const mine = (method: Method, projectId: string, path?: string, body?: object) =>
    ok(at(cd.subject, method, projectId, path, body));

  const begin: InvitationsSuite["begin"] = (projectId, title, extra) =>
    mine("post", projectId, "", { title, type: "invitation", channels: ["whatsapp"], ...extra });
  const version: InvitationsSuite["version"] = (projectId, invitationId, body = {}) =>
    mine("post", projectId, `/${invitationId}/versions`, body);
  const share: InvitationsSuite["share"] = (projectId, { invitationId, versionId }) =>
    at(cd.subject, "post", projectId, `/${invitationId}/versions/${versionId}/share`, {});
  const shownAgain: InvitationsSuite["shownAgain"] = async (projectId, invitationId, words) => {
    const next = await version(projectId, invitationId, { words: words ?? EVERYONE });
    return ok(share(projectId, { invitationId, versionId: newestOf(next).id }));
  };

  return {
    designs,
    at,
    own: ({ subject }, projectId, path = "") =>
      suite.call(subject, "get", `/projects/weddings/${projectId}/invitations${path}`),
    begin,
    version,
    share,
    shownAgain,
    one: (projectId, invitationId, subject = cd.subject) =>
      ok(at(subject, "get", projectId, `/${invitationId}`)),
    listed: async (projectId) => (await mine("get", projectId)).items,
    picture: async (projectId, { invitationId, versionId }, caption = "The front") => {
      const path = `/${invitationId}/versions/${versionId}/pictures`;
      const body = { mimeType: "image/jpeg", sizeBytes: 4, caption };
      const added: TeamPicture = await mine("post", projectId, path, body);
      const file = `${projectId}/invitations${path}/${added.id}`;
      const res = await designs.upload(cd.subject, file);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return res.body.data;
    },
    shown: async (projectId, title, words) =>
      shownAgain(projectId, (await begin(projectId, title)).id, words),
  };
}
