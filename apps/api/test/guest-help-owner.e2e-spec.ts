import type { GuestHelpItem, GuestHelpPeople } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { auditsOf } from "./functions-suite.js";
import { startRsvp, type RsvpSuite } from "./rsvp-suite.js";
import type { Login } from "./weddings-suite.js";

/** Who of the team has a guest's call for help (TW-57, phase 3 slice 2e, D-370). */
describe("A guest's call for help has an owner (e2e)", () => {
  let rsvp: RsvpSuite;
  let host: Login;
  let manager: Login;
  let designer: Login;
  let outsider: Login;
  let projectId: string;
  let secret: string;
  const team = () => rsvp.rsvp;

  beforeAll(async () => {
    rsvp = await startRsvp("E2E-Owner");
    host = await rsvp.suite.staff("host", "hospitality");
    manager = await rsvp.suite.staff("manager", "project_manager");
    designer = await rsvp.suite.staff("designer", "creative");
    outsider = await rsvp.suite.staff("outsider", "rsvp_team");
    projectId = await rsvp.rsvpWedding("Owned", host, manager, designer);
    ({ secret } = await rsvp.link(projectId, { scope: "wedding" }));
  });
  beforeEach(() => rsvp.forgetTries());
  afterAll(() => rsvp.suite.close());

  const read = async <T>(login: Login, path: string): Promise<T> => {
    const res = await rsvp.on(login.subject, "get", projectId, `/guest-help${path}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data as T;
  };
  const list = async (login: Login, view: string): Promise<string[]> => {
    const { items } = await read<{ items: GuestHelpItem[] }>(login, `?view=${view}`);
    return items.map(({ name }) => name);
  };
  const give = (login: Login, id: string, userId: string) =>
    rsvp.on(login.subject, "post", projectId, `/guest-help/${id}/give`, { userId });
  let tries = 0;
  const ask = async (name: string): Promise<string> => {
    tries += 1;
    await rsvp.find(secret, { name, phone: `+91 98765 0020${tries}` });
    const { items } = await read<{ items: GuestHelpItem[] }>(team(), "");
    return items.find((item) => item.name === name)?.id ?? "";
  };
  const toldOf = (login: Login) =>
    rsvp.suite.prisma.notification.count({
      where: { recipientId: login.userId, templateKey: "guest.given", channel: "in_app" },
    });

  it("is taken by whoever presses first, and shown as theirs", async () => {
    const id = await ask("Vikram Das");
    await ask("Sunita Rao");
    expect(await read(team(), "/counts")).toEqual({ open: 2, yours: 0 });
    const res = await give(team(), id, team().userId);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: "open", takenBy: { id: team().userId } });
    expect(await read(team(), "/counts")).toEqual({ open: 2, yours: 1 });
    expect(await read(host, "/counts")).toEqual({ open: 2, yours: 0 });
    expect(await list(team(), "yours")).toEqual(["Vikram Das"]);
    expect(await list(host, "yours")).toEqual([]);
    expect(await toldOf(team())).toBe(0);
    expect((await give(team(), id, team().userId)).status).toBe(409);
    const [event] = (await auditsOf(rsvp.suite, id)).slice(-1);
    expect(event?.afterJson).toEqual({ assignedUserId: team().userId });
  });

  it("goes to somebody else who answers guests, who is told", async () => {
    const id = await ask("Meera Joshi");
    const { items } = await read<GuestHelpPeople>(team(), "/people");
    const ids = items.map((person) => person.id);
    expect(ids).toEqual(expect.arrayContaining([team().userId, host.userId, manager.userId]));
    expect(ids).not.toContain(designer.userId);
    expect(ids).not.toContain(outsider.userId);
    const res = await give(team(), id, host.userId);
    expect(res.body.data).toMatchObject({ takenBy: { id: host.userId } });
    expect(await toldOf(host)).toBe(1);
    expect(await list(host, "yours")).toEqual(["Meera Joshi"]);
    for (const nobody of [designer, outsider]) {
      const refused = await give(team(), id, nobody.userId);
      expect([refused.status, refused.body.error.details[0].path]).toEqual([400, "userId"]);
    }
  });

  it("keeps its owner once it is settled, and is given to nobody then", async () => {
    const id = await ask("Harish Iyer");
    await give(host, id, host.userId);
    const path = `/guest-help/${id}/close`;
    const closed = await rsvp.on(team().subject, "post", projectId, path, { note: "Not invited" });
    expect(closed.body.data).toMatchObject({ status: "closed", takenBy: { id: host.userId } });
    expect((await give(host, id, team().userId)).status).toBe(409);
    expect(await list(host, "settled")).toEqual(["Harish Iyer"]);
    expect(await list(host, "yours")).not.toContain("Harish Iyer");
  });

  it("is one page of its wedding's team alone", async () => {
    const id = await ask("Rhea Kapoor");
    const one = await read<GuestHelpItem>(host, `/${id}`);
    expect(one).toMatchObject({ id, name: "Rhea Kapoor", takenBy: null });
    for (const { subject } of [outsider, designer]) {
      for (const path of ["", "/counts", "/people", `/${id}`]) {
        const res = await rsvp.on(subject, "get", projectId, `/guest-help${path}`);
        expect(res.status, path).toBe(404);
      }
      expect((await give({ ...host, subject }, id, host.userId)).status).toBe(404);
    }
    const elsewhere = await rsvp.rsvpWedding("Next door");
    const there = await rsvp.on(team().subject, "get", elsewhere, `/guest-help/${id}`);
    expect(there.status).toBe(404);
  });
});
