import { describe, expect, it, vi } from "vitest";

import { Prisma } from "../../generated/prisma/client.js";
import type { SignInPlan } from "../crm/accounts/client-sign-ins.service.js";
import { WeddingFamilyService } from "./wedding-family.service.js";

const ACCESS = { key: "projects.project_members_client_users.create", scope: "all" } as const;
const PRINCIPAL = { type: "staff", userId: "pm-1" } as never;
const RHEA = {
  id: "member-1",
  userId: "rhea",
  clientSide: "bride",
  invitedAt: null,
  user: { name: "Rhea", email: "rhea@example.com", phone: null, status: "active" },
};
const MAKE: SignInPlan = {
  kind: "make",
  reach: { name: "Kabir", email: "kabir@example.com", phone: "+919800000001" },
  relation: "Groom",
  contact: null,
};
const ASK = {
  kind: "new",
  clientSide: "groom",
  name: "Kabir",
  relation: "Groom",
  email: "kabir@example.com",
  phone: "+919800000001",
} as const;

interface Setup {
  readonly account?: string;
  readonly rows?: readonly (typeof RHEA)[];
  readonly plan?: SignInPlan;
  readonly join?: () => Promise<string>;
  readonly isSent?: boolean;
}

function build({ account = "active", rows = [RHEA], plan = MAKE, join, isSent = true }: Setup) {
  const signIns = {
    plan: vi.fn(async () => plan),
    planAgain: vi.fn(async () => plan),
    open: vi.fn(async () =>
      plan.kind === "ready"
        ? { userId: plan.userId, invitation: null }
        : { userId: "kabir", invitation: { invitee: {}, inviteToken: "t" } },
    ),
    send: vi.fn(async () => isSent),
    end: vi.fn(async () => undefined),
    people: vi.fn(async () => [{ userId: "rhea", relation: "Bride", isMain: true }]),
  };
  const family = {
    list: vi.fn(async () => rows),
    onAnother: vi.fn(async () => new Set<string>()),
    join: vi.fn(join ?? (async () => "member-2")),
    invitedAgain: vi.fn(async () => undefined),
  };
  const sessions = { revokeAllForUser: vi.fn(async () => undefined) };
  const principals = { invalidateEntitlements: vi.fn() };
  const notices = { joinedFamily: vi.fn(async () => undefined) };
  const team = { leave: vi.fn(async () => true) };
  const service = new WeddingFamilyService(
    { $transaction: (work: (tx: unknown) => unknown) => work({}) } as never,
    { find: async () => ({ id: "wed-1", accountId: "acc-1", status: "planning" }) } as never,
    { statusOf: async () => account } as never,
    family as never,
    team as never,
    signIns as never,
    principals as never,
    sessions as never,
    { record: async () => undefined } as never,
    notices as never,
  );
  const add = (body: object = ASK) => service.add(PRINCIPAL, ACCESS, "wed-1", body as never);
  return { service, add, signIns, family, sessions, principals, notices };
}

describe("WeddingFamilyService", () => {
  it("refuses while the client's account is paused or closed, before anything is made", async () => {
    for (const [account, message] of [
      ["suspended", "This client’s account is paused"],
      ["closed", "This client’s account is closed"],
    ] as const) {
      const { add, signIns } = build({ account });
      await expect(add()).rejects.toMatchObject({ code: "conflict", message });
      expect(signIns.open).not.toHaveBeenCalled();
    }
  });

  it("takes two people and no more, one a side", async () => {
    const noSide = { ...RHEA, userId: "x", clientSide: null } as unknown as typeof RHEA;
    await expect(build({ rows: [RHEA, noSide] }).add()).rejects.toMatchObject({
      message: "Two people represent this family already. Remove one first.",
    });
    await expect(build({}).add({ ...ASK, clientSide: "bride" })).rejects.toMatchObject({
      message: "The bride’s side has someone already. Remove them first.",
    });
  });

  it("answers the same when someone else took the side meanwhile (the table's unique index)", async () => {
    const taken = new Prisma.PrismaClientKnownRequestError("taken", {
      code: "P2002",
      clientVersion: "test",
    });
    const { add, signIns } = build({ join: () => Promise.reject(taken) });
    await expect(add()).rejects.toMatchObject({
      code: "conflict",
      message: "The groom’s side has someone already. Remove them first.",
    });
    expect(signIns.send).not.toHaveBeenCalled();
  });

  it("says when the invitation could not be sent; the person is invited all the same", async () => {
    await expect(build({ isSent: false }).add()).resolves.toMatchObject({ invitation: "not_sent" });
  });

  it("refuses another invitation for someone who signs in already", async () => {
    const { service } = build({ plan: { kind: "ready", userId: "rhea" } });
    const again = service.inviteAgain(PRINCIPAL, ACCESS, "wed-1", "rhea");
    await expect(again).rejects.toMatchObject({ message: "Rhea signs in already" });
  });

  it("ends the sign-in and its sessions with the place, but never the client's own", async () => {
    const own = build({});
    await own.service.remove(PRINCIPAL, ACCESS, "wed-1", "rhea");
    expect(own.signIns.end).not.toHaveBeenCalled();
    expect(own.sessions.revokeAllForUser).not.toHaveBeenCalled();
    expect(own.principals.invalidateEntitlements).toHaveBeenCalledWith("rhea");

    const kabir = { ...RHEA, id: "member-2", userId: "kabir", clientSide: "groom" };
    const made = build({ rows: [RHEA, kabir] });
    await made.service.remove(PRINCIPAL, ACCESS, "wed-1", "kabir");
    expect(made.signIns.end).toHaveBeenCalledWith("kabir", "pm-1", expect.anything());
    expect(made.sessions.revokeAllForUser).toHaveBeenCalledWith("kabir", "membership_removed");
  });
});
