import { describe, expect, it } from "vitest";

import {
  goesUpAt,
  incidentsInOrder,
  incidentWords,
  isIncidentOpen,
  isIncidentSerious,
  minutesBeforeUp,
} from "./incidents";
import {
  INCIDENT_TITLE_MAX,
  incidentHolderSent,
  incidentPolicy,
  type Incident,
} from "./schemas/incidents";

const incident = (title: string, extra: Partial<Incident>): Incident => ({
  id: "018f0000-0000-7000-8000-000000000001",
  functionId: null,
  category: "venue",
  severity: "medium",
  title,
  description: null,
  status: "open",
  reportedBy: { id: "018f0000-0000-7000-8000-000000000002", name: "Zoya Khan" },
  reportedAt: "2027-02-13T13:00:00.000Z",
  holder: null,
  nextCheckAt: null,
  goesUpAt: null,
  wentUpAt: null,
  photos: [],
  fixedAt: null,
  fixedBy: null,
  fix: null,
  isShownToFamily: false,
  lines: [],
  version: 1,
  ...extra,
});

describe("incidents (D-411)", () => {
  it("has the worst first, of two as bad the one that waits longest, and the last fixed on top of the fixed", () => {
    const { open, fixed } = incidentsInOrder([
      incident("Late van", { reportedAt: "2027-02-13T12:00:00.000Z" }),
      incident("Water near a cable", { severity: "critical", status: "escalated" }),
      incident("Wrong name", {
        severity: "low",
        status: "closed",
        fixedAt: "2027-02-13T10:00:00Z",
      }),
      incident("Guest felt faint", { severity: "high", status: "in_progress" }),
      incident("Lights flicker", { reportedAt: "2027-02-13T11:00:00.000Z" }),
      incident("Lost bag", { status: "resolved", fixedAt: "2027-02-13T11:00:00Z" }),
    ]);
    expect(open.map(({ title }) => title)).toEqual([
      "Water near a cable",
      "Guest felt faint",
      "Lights flicker",
      "Late van",
    ]);
    expect(fixed.map(({ title }) => title)).toEqual(["Lost bag", "Wrong name"]);
    expect(["resolved", "closed", "escalated"].map((s) => isIncidentOpen(s as "resolved"))).toEqual(
      [false, false, true],
    );
  });

  it("goes up after the minutes of its severity, and never by itself for a low or medium one", () => {
    const policy = incidentPolicy.parse({ criticalMinutes: 5 });
    expect(policy).toEqual({ criticalMinutes: 5, highMinutes: 15 });
    const openSince = new Date("2027-02-13T13:00:00.000Z");
    expect(goesUpAt({ severity: "critical", openSince }, policy)?.toISOString()).toBe(
      "2027-02-13T13:05:00.000Z",
    );
    expect(minutesBeforeUp("high", policy)).toBe(15);
    expect(goesUpAt({ severity: "medium", openSince }, policy)).toBeNull();
    expect((["low", "medium", "high", "critical"] as const).map(isIncidentSerious)).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });

  it("names itself by the first sentence of what somebody typed", () => {
    expect(incidentWords(" Stage lights flicker. The power strip near the DJ is warm. ")).toEqual({
      title: "Stage lights flicker",
      description: "The power strip near the DJ is warm.",
    });
    expect(incidentWords("Late van from the airport")).toEqual({
      title: "Late van from the airport",
      description: null,
    });
    expect(incidentWords("Is the stage safe? Water near it\nand a cable")).toEqual({
      title: "Is the stage safe?",
      description: "Water near it\nand a cable",
    });
    expect(incidentWords("Mr. Solanki is stuck\nIn the lift").title).toBe("Mr. Solanki is stuck");
  });

  it("cuts a very long first sentence at a word, and keeps all of it beneath", () => {
    const typed = "the cable by the stage is wet ".repeat(12).trim();
    const { title, description } = incidentWords(typed);
    expect(title.length).toBeLessThanOrEqual(INCIDENT_TITLE_MAX);
    expect(title).toMatch(/\w…$/);
    expect(description).toBe(typed);
    expect(incidentWords("x".repeat(300)).title).toHaveLength(INCIDENT_TITLE_MAX);
  });

  it("takes one of AMPM's, or a name with a number that can be called", () => {
    const engineer = { name: "Mr Solanki", phone: "+91 98 1234-5678" };
    expect(incidentHolderSent.parse(engineer)).toEqual(engineer);
    expect(incidentHolderSent.safeParse({ name: "Mr Solanki", phone: "ask Zoya" }).success).toBe(
      false,
    );
    expect(incidentHolderSent.safeParse({ name: "Mr Solanki" }).success).toBe(false);
  });
});
