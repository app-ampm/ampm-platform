import { describe, expect, it } from "vitest";

import { familyPeople, toClientWeddingDetail } from "./client-weddings.view.js";
import type { FamilyContactRow, RepresentativeRow } from "./wedding-family.repository.js";
import type { TeamMemberRow } from "./wedding-team.repository.js";

const RHEA: RepresentativeRow = {
  id: "member-1",
  userId: "rhea",
  clientSide: "bride",
  invitedAt: null,
  user: { name: "Rhea K", email: "rhea@example.com", phone: null, status: "active" },
};
const contact = (over: Partial<FamilyContactRow>): FamilyContactRow => ({
  id: "contact-1",
  userId: null,
  name: "Rhea Kapoor",
  relation: "Bride",
  phone: "+919800000001",
  email: "rhea@example.com",
  isDecisionMaker: true,
  ...over,
});
const WEDDING = {
  id: "wedding-1",
  code: "AMPM-2026-014",
  name: "Rhea & Aarav",
  status: "planning",
  onHoldClientMessage: null,
  closedAt: null,
  clientAccessUntil: null,
  archivedAt: null,
  dateFrom: new Date("2027-04-21T00:00:00.000Z"),
  dateTo: new Date("2027-04-23T00:00:00.000Z"),
  datesTentative: true,
  destination: { id: "udaipur", name: "Udaipur" },
  primaryHotel: null,
  guestEstimate: 200,
  guestEstimateConfirmed: false,
} as const;

describe("familyPeople (CP-21)", () => {
  it("puts the two who sign in first, with what the client's record says of them", () => {
    const father = contact({
      id: "contact-2",
      name: "Dev Kapoor",
      relation: "Father of the bride",
    });
    const people = familyPeople([RHEA], [father, contact({ userId: "rhea" })], "rhea");
    expect(people.map(({ name }) => name)).toEqual(["Rhea Kapoor", "Dev Kapoor"]);
    expect(people[0]).toMatchObject({
      id: "contact-1",
      relation: "Bride",
      phone: "+919800000001",
      isDecisionMaker: true,
      represents: { side: "bride", status: "active" },
      isYou: true,
    });
    expect(people[1]).toMatchObject({ represents: null, isYou: false });
  });

  it("still names one who signs in and is not on the record", () => {
    const invited = { ...RHEA, user: { ...RHEA.user, status: "invited" } as const };
    expect(familyPeople([invited], [], "someone-else")).toEqual([
      {
        id: "member-1",
        name: "Rhea K",
        relation: null,
        phone: null,
        email: "rhea@example.com",
        isDecisionMaker: false,
        represents: { side: "bride", status: "invited" },
        isYou: false,
      },
    ]);
  });
});

describe("toClientWeddingDetail (CP-21)", () => {
  const member = (name: string, roleKeys: string[], isLead = false): TeamMemberRow => ({
    id: `user-${name}`,
    membershipId: `seat-${name}`,
    name,
    isLead,
    roleKeys,
    canReadIdentity: false,
    roleNames: roleKeys.map((key) => `The ${key} role`),
  });

  it("says what each of AMPM's people does, and never the role's own name", () => {
    const team = [
      member("Priya", ["project_manager"], true),
      member("Ishaan", ["creative", "vendor_coordinator"]),
      member("Sam", ["super_admin", "night_desk"]),
    ];
    const parts = { wedding: WEDDING, hotels: [], venues: [], family: [], team };
    expect(toClientWeddingDetail(parts).team).toEqual([
      { id: "seat-Priya", name: "Priya", isLead: true, works: ["planning"] },
      { id: "seat-Ishaan", name: "Ishaan", isLead: false, works: ["design", "vendors"] },
      { id: "seat-Sam", name: "Sam", isLead: false, works: [] },
    ]);
  });

  it("lists the main hotel first and leaves the team's notes and a venue's contact out", () => {
    const hotel = (id: string, name: string, hotelRole: "primary" | "overflow") => ({
      id: `place-${id}`,
      hotelRole,
      notes: "Ask for the old rate",
      hotel: { id, name, destination: { name: "Udaipur" } },
    });
    const venue = {
      id: "temple",
      name: "Eklingji Temple",
      address: "Kailashpuri",
      capacity: 300,
      notes: "The priest is paid in cash",
      contactName: "Mr Purohit",
      contactPhone: "+919800000009",
    };
    const detail = toClientWeddingDetail({
      wedding: WEDDING,
      hotels: [hotel("a", "Aravalli Retreat", "overflow"), hotel("b", "Lake Pavilion", "primary")],
      venues: [venue],
      family: [],
      team: [],
    });
    expect(detail.hotels.map(({ name, role }) => [name, role])).toEqual([
      ["Lake Pavilion", "primary"],
      ["Aravalli Retreat", "overflow"],
    ]);
    expect(detail.venues).toEqual([
      { id: "temple", name: "Eklingji Temple", address: "Kailashpuri" },
    ]);
    expect(JSON.stringify(detail)).not.toMatch(/old rate|Purohit|paid in cash|9800000009/);
  });
});
