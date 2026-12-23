import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, PM, SA } from "./budget-suite.js";
import { startContracts, type ContractsSuite, type Kind } from "./contracts-suite.js";
import type { Login } from "./weddings-suite.js";

/** A figure and a name that stand nowhere else, so finding one in an answer means it leaked. */
const PAID = 61_234_500;
const VENDOR = "Zebra Sound and Light";

/**
 * Who reads and keeps which contracts, and which costs (permission-matrix §5.7, D-324), on one wedding: every
 * role that has a login, and the family, on every route.
 */
describe("Who reaches a wedding's contracts and costs (e2e)", () => {
  let contracts: ContractsSuite;
  let id: string;
  let kiara: Login;
  const people: Record<string, string> = { SA, FA, PM, HT };
  const contract: Record<string, string> = {};
  const line: Record<string, string> = {};

  beforeAll(async () => {
    contracts = await startContracts("E2E-PapersWho");
    const { suite, budget } = contracts;
    id = await suite.wedding("Whole");
    const elsewhere = await suite.wedding("Elsewhere");
    kiara = await suite.approver("cwho-k", id);
    people["family"] = kiara.subject;
    const onTeam = [
      ["CD", "creative"],
      ["HL", "hospitality"],
      ["VC", "vendor_coordinator"],
      ["RG", "rsvp_team"],
      ["SM", "sales"],
    ] as const;
    for (const [role, key] of onTeam) {
      people[role] = (await suite.staff(`cwho-${role}`.toLowerCase(), key, id)).subject;
    }
    people["other PM"] = (await suite.staff("cwho-opm", "project_manager", elsewhere)).subject;
    people["other VC"] = (await suite.staff("cwho-ovc", "vendor_coordinator", elsewhere)).subject;
    const hotelId = await contracts.hotel(id);
    const cost = inr(PAID);
    const hotel = { title: "Rooms", supplier: { party: "hotel", hotelId }, cost };
    const vendor = { title: "Sound", supplier: { party: "vendor", name: VENDOR }, cost };
    contract["hotel"] = (await contracts.write(id, hotel)).id;
    contract["vendor"] = (await contracts.write(id, vendor)).id;
    contract["client"] = (await contracts.writeForClient(id)).id;
    line["hotel"] = (await budget.add(id, { side: "hotel" })).id;
    line["vendor"] = (await budget.add(id, { side: "vendor" })).id;
    const sharing = { lineIds: [line["vendor"]], clientVisible: true };
    expect((await budget.at(SA, "post", id, "/sharing", sharing)).status).toBe(200);
  });
  afterAll(async () => contracts.suite.close());

  const as = (role: string) => people[role] ?? role;
  /** The parties of the contracts a role is shown; the status when it is shown none. */
  const seen = async (role: string, kind: Kind) => {
    const { status, body } = await contracts.at(as(role), "get", id, kind);
    if (status !== 200) {
      expect(JSON.stringify(body)).not.toContain(VENDOR);
      return status;
    }
    return body.data.items.map(({ party }: { party: string }) => party).sort();
  };

  it.each([
    ["SA", ["client"], ["hotel", "vendor"]],
    ["FA", ["client"], ["hotel", "vendor"]],
    ["PM", ["client"], ["hotel", "vendor"]],
    ["SM", ["client"], 404],
    ["HT", 404, ["hotel"]],
    ["VC", 404, ["vendor"]],
    ["CD", 404, 404],
    ["HL", 404, 404],
    ["RG", 404, 404],
    ["other PM", 404, 404],
    // Vendors are looked after across every wedding, as hotels are (permission-matrix §2).
    ["other VC", 404, ["vendor"]],
    ["family", 404, 404],
  ])("shows %s of the client’s %j, and of the hotels’ and vendors’ %j", async (...expected) => {
    const [role, theirs, ours] = expected;
    expect([await seen(role, "client"), await seen(role, "suppliers")]).toEqual([theirs, ours]);
  });

  /** What a role is answered when it tries to change the title of one of each kind. */
  const changing = async (role: string) => {
    const title = { title: "Changed" };
    const change = async (kind: Kind, party: string) =>
      (await contracts.at(as(role), "patch", id, kind, `/${contract[party]}`, title)).status;
    return [
      await change("client", "client"),
      await change("suppliers", "hotel"),
      await change("suppliers", "vendor"),
    ];
  };

  it.each([
    ["SA", [200, 200, 200]],
    ["FA", [200, 200, 200]],
    ["HT", [404, 200, 404]],
    ["VC", [404, 404, 200]],
    ["SM", [403, 404, 404]],
    ["CD", [404, 404, 404]],
    ["other PM", [404, 404, 404]],
    ["family", [404, 404, 404]],
  ])("answers %s, changing the client’s, a hotel’s and a vendor’s, with %j", async (role, all) => {
    const statuses = await changing(role);
    expect(statuses).toEqual(all);
  });

  it("the Project Manager changes the client’s, and only reads the others", async () => {
    expect(await changing("PM")).toEqual([200, 403, 403]);
  });

  it("is written by those who agree it: a team with its own side, and the client’s by Finance", async () => {
    const hotelId = await contracts.hotel(id);
    const rooms = { title: "Rooms", supplier: { party: "hotel", hotelId }, cost: inr(1) };
    const band = { title: "Band", supplier: { party: "vendor", name: "Dhol" }, cost: inr(1) };
    const planning = { title: "Planning", amount: inr(1) };
    const write = async (role: string, kind: Kind, body: object) =>
      (await contracts.at(as(role), "post", id, kind, "", body)).status;
    const all = async (role: string) => [
      await write(role, "suppliers", rooms),
      await write(role, "suppliers", band),
      await write(role, "client", planning),
    ];
    expect(await all("SA")).toEqual([201, 201, 201]);
    expect(await all("HT")).toEqual([201, 403, 404]);
    expect(await all("VC")).toEqual([403, 201, 404]);
    expect(await all("FA")).toEqual([403, 403, 201]);
    expect(await all("PM")).toEqual([403, 403, 403]);
  });

  /** What a role is answered when it reads and adds a cost on a hotel's line and on a vendor's. */
  const costing = async (role: string) => {
    const entry = { description: "Deposit", amount: inr(100), incurredAt: "2026-12-01" };
    const statuses: number[] = [];
    for (const side of ["hotel", "vendor"]) {
      const path = `/lines/${line[side]}/cost-entries`;
      statuses.push((await contracts.budget.at(as(role), "get", id, path)).status);
      statuses.push((await contracts.budget.at(as(role), "post", id, path, entry)).status);
    }
    return statuses;
  };

  it.each([
    ["SA", [200, 201, 200, 201]],
    ["FA", [200, 201, 200, 201]],
    ["PM", [200, 201, 200, 201]],
    ["HT", [200, 201, 404, 404]],
    ["VC", [404, 404, 200, 201]],
    ["CD", [404, 404, 404, 404]],
    ["HL", [404, 404, 404, 404]],
    ["SM", [404, 404, 404, 404]],
    ["RG", [404, 404, 404, 404]],
    ["other VC", [404, 404, 404, 404]],
    ["family", [404, 404, 404, 404]],
  ])("answers %s about the costs of a hotel’s line and a vendor’s with %j", async (role, all) => {
    expect(await costing(role)).toEqual(all);
  });

  it("A-4: tells the family nothing of a supplier, a contract or a cost, on any page of theirs", async () => {
    const { call } = contracts.suite;
    const lineId = line["vendor"];
    for (const path of ["/budget", `/budget/lines/${lineId}`, "", "/home"]) {
      const { body } = await call(kiara.subject, "get", `/projects/weddings/${id}${path}`);
      const said = JSON.stringify(body);
      for (const kept of [VENDOR, String(PAID), "contract", "spent", "cost", "supplier"]) {
        expect(said, path).not.toContain(kept);
      }
    }
  });

  it("tells the team who may not know costs nothing of who a line is bought from", async () => {
    const { data } = (await contracts.budget.at(as("CD"), "get", id, "")).body;
    const said = JSON.stringify(data);
    for (const kept of [VENDOR, "contract", "spent"]) expect(said).not.toContain(kept);
  });
});
