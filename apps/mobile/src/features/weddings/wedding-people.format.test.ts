import type { WeddingRepresentative } from "@ampm/core";

import {
  invitationResult,
  leavingWords,
  openSides,
  reachWords,
  removalWords,
  representativeRole,
  teamRoles,
  waitingWords,
} from "./wedding-people.format";

const NOW = new Date("2026-11-06T06:30:00.000Z");

const person = (overrides: Partial<WeddingRepresentative> = {}): WeddingRepresentative => ({
  userId: "018f0000-0000-7000-8000-0000000f0001",
  name: "Rakesh Sharma",
  clientSide: "bride",
  relation: "Father of the bride",
  email: "rakesh@example.com",
  phone: "+919876543210",
  status: "active",
  invitedAt: null,
  keepsSignIn: false,
  ...overrides,
});

it("says what each does, and for whom", () => {
  expect(teamRoles({ roleNames: ["Production", "Guest Hospitality"] })).toBe(
    "Production, Guest Hospitality",
  );
  expect(teamRoles({ roleNames: [] })).toBe("No role yet");
  expect(representativeRole(person())).toBe("Father of the bride");
  expect(representativeRole(person({ relation: "Uncle", clientSide: "groom" }))).toBe(
    "Uncle, the groom’s side",
  );
  expect(representativeRole(person({ relation: "primary_contact", clientSide: null }))).toBe(
    "Main contact",
  );
});

it("says whether they have come in yet", () => {
  expect(waitingWords(person(), NOW)).toBeUndefined();
  const invited = person({ status: "invited", invitedAt: "2026-11-03T06:30:00.000Z" });
  expect(waitingWords(invited, NOW)).toBe("Invited 3 November");
});

it("leaves room for one person a side, and two at most", () => {
  expect(openSides({ items: [] })).toEqual(["bride", "groom"]);
  expect(openSides({ items: [person()] })).toEqual(["groom"]);
  const early = person({ clientSide: null });
  expect(openSides({ items: [early] })).toEqual(["bride", "groom"]);
  expect(openSides({ items: [early, person()] })).toEqual([]);
});

it("never says someone loses a wedding their role still opens", () => {
  expect(leavingWords({ seesEveryWedding: true }, false)).toBe(
    "They still see it, as they see every wedding.",
  );
  expect(leavingWords({ seesEveryWedding: false }, true)).toBe(
    "You lose this wedding at once. What you did stays.",
  );
});

it("says where the invitation and the code go, as far as AMPM knows", () => {
  const reach = { email: "kabir@example.com", phone: "+919876501234" };
  expect(reachWords(reach)).toBe(
    "The invitation goes to kabir@example.com. They sign in with a code sent to +919876501234.",
  );
  expect(reachWords({ ...reach, email: null })).toBe(
    "They sign in with a code sent to +919876501234.",
  );
  expect(reachWords({ email: null, phone: null })).toBe("");
});

it("says first what taking someone off does to their sign-in", () => {
  expect(removalWords(person())).toMatch(/their sign-in ends with it/);
  expect(removalWords(person({ keepsSignIn: true }))).toMatch(/They still sign in for the rest/);
  expect(removalWords(person({ status: "invited" }))).toMatch(/invitation stops working at once/);
});

it("never calls an invitation sent that was not", () => {
  expect(invitationResult("sent", "Rakesh").title).toBe("Rakesh has been invited");
  expect(invitationResult("not_needed", "Rakesh").title).toBe("The wedding is open to Rakesh");
  expect(invitationResult("not_sent", "Rakesh")).toMatchObject({ tone: "danger" });
});
