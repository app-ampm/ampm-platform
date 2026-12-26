import { describe, expect, it } from "vitest";

import { weddingIncidents, type Incident, type WeddingIncidents } from "../schemas/incidents";
import { withIncidentChanged, type IncidentChange } from "./incident-changes";

const id = (n: number) => `0192f1a0-0000-7000-8000-00000000000${n}`;
const AT = "2027-02-13T14:05:00.000Z";
const ASHA = { id: id(1), name: "Asha" };
const made = { projectId: id(8), happenedAt: AT };

const none: WeddingIncidents = {
  ...{ functions: [], incidents: [], seniors: [] },
  people: [{ id: id(2), name: "Kabir", phone: "+919820011122" }],
};
const report: IncidentChange = {
  ...{ ...made, id: id(3), kind: "incident_report" },
  body: {
    ...{ functionId: null, category: "venue", severity: "critical" },
    ...{ title: "The lights went out", description: null, holder: { userId: id(2) } },
  },
};
const after = (...changes: readonly IncidentChange[]): Incident => {
  const all = changes.reduce((now, change) => withIncidentChanged(now, change, ASHA), none);
  // What a page is shown is read like any answer of AMPM's.
  const [incident] = weddingIncidents.parse(all).incidents;
  if (!incident) throw new Error("no incident");
  return incident;
};

describe("incidents without a signal (D-413)", () => {
  it("are there once reported, with whom they went to and their first lines", () => {
    const incident = after(report, report);
    expect(incident).toMatchObject({
      ...{ id: id(3), status: "assigned", reportedBy: ASHA, reportedAt: AT },
      holder: { userId: id(2), name: "Kabir", phone: "+919820011122" },
    });
    expect(incident.lines.map(({ kind, to }) => [kind, to])).toEqual([
      ["reported", null],
      ["given", "Kabir"],
    ]);
    expect(new Set(incident.lines.map((line) => line.id)).size).toBe(2);
    expect(
      withIncidentChanged(withIncidentChanged(none, report, ASHA), report, ASHA).incidents,
    ).toHaveLength(1);
  });

  it("are written about, taken up, fixed and opened again", () => {
    const of = { ...made, recordId: id(3) };
    const note: IncidentChange = {
      ...{ ...of, id: id(4), kind: "incident_note", body: { text: "Half the hall is dark" } },
    };
    const start: IncidentChange = {
      ...{ ...of, id: id(5), kind: "incident_move", seen: "assigned" },
      body: { status: "in_progress", text: null },
    };
    const fix: IncidentChange = {
      ...{ ...of, id: id(6), kind: "incident_move", seen: "in_progress" },
      body: { status: "resolved", text: "The fuse was changed" },
    };
    const fixed = after(report, note, note, start, fix);
    expect(fixed).toMatchObject({
      status: "resolved",
      fixedBy: "Asha",
      fix: "The fuse was changed",
    });
    const kinds = ["reported", "given", "note", "started", "fixed"];
    expect(fixed.lines.map(({ kind }) => kind)).toEqual(kinds);
    const back: IncidentChange = {
      ...{ ...of, id: id(7), kind: "incident_move", seen: "resolved" },
      body: { status: "assigned", text: "It went out again" },
    };
    expect(after(report, start, fix, back)).toMatchObject({ status: "assigned", fixedAt: null });
    // Somebody else moved it first: AMPM's stands.
    expect(after(report, fix).status).toBe("assigned");
  });

  it("go to somebody else only from whom they were seen with", () => {
    const give: IncidentChange = {
      ...{ ...made, id: id(4), kind: "incident_give", recordId: id(3) },
      seen: { userId: id(2), name: "Kabir", phone: null },
      body: { holder: { name: "The hotel", phone: null }, nextCheckAt: AT },
    };
    expect(after(report, give)).toMatchObject({
      ...{ holder: { userId: null, name: "The hotel" }, nextCheckAt: AT },
    });
    expect(after(report, { ...give, seen: null }).holder?.name).toBe("Kabir");
    const same = { ...give, body: { holder: { userId: id(2) }, nextCheckAt: AT } };
    expect(after(report, same).lines).toHaveLength(2);
  });
});
