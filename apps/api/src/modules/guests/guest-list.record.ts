import { Injectable } from "@nestjs/common";
import { formatDay, indiaClock, indiaDay } from "@ampm/core";

import {
  ERASED,
  type GuestErasure,
  GuestRecord,
  type Held,
  type HeldFact,
  type HeldGuest,
} from "../../common/guest-record.js";
import { PrismaService } from "../../db/prisma.service.js";
import { isoDay } from "../../db/stored-times.js";
import { Prisma } from "../../generated/prisma/client.js";
import { householdAfter, HOUSEMATE, nextContact } from "./after-erasure.js";
import { fullName } from "./guest-name.js";
import { ANSWERS, CAME_FROM, FOODS, LANGUAGES, REPLIED, SIDES } from "./held-words.js";
import { HouseholdGuestsRepository } from "./household-guests.repository.js";
import { HouseholdsRepository } from "./households.repository.js";

type Tx = Prisma.TransactionClient;

const PERSON = {
  salutation: true,
  firstName: true,
  lastName: true,
  relationToCouple: true,
  ageBand: true,
  age: true,
  email: true,
  phone: true,
  whatsappNumber: true,
  city: true,
  country: true,
  dietaryPreference: true,
  specialRequests: true,
  allergiesText: true,
  accessibilityNeeds: true,
  internalNotes: true,
  source: true,
  createdAt: true,
  attendance: {
    where: { deletedAt: null, isInvited: true },
    orderBy: [{ weddingFunction: { functionDate: "asc" } }, { functionId: "asc" }],
    select: {
      status: true,
      respondedAt: true,
      weddingFunction: { select: { name: true, functionDate: true } },
    },
  },
  checkIns: {
    where: { deletedAt: null },
    orderBy: [{ cameAt: "asc" }, { id: "asc" }],
    select: { cameAt: true, weddingFunction: { select: { name: true } } },
  },
  household: {
    select: {
      name: true,
      side: true,
      tier: true,
      language: true,
      whatsappOptInAt: true,
      internalNotes: true,
      replies: {
        where: { deletedAt: null },
        orderBy: { submittedAt: "asc" },
        select: { channel: true, submittedAt: true, noticeVersion: true },
      },
    },
  },
} as const satisfies Prisma.GuestSelect;

type Person = Prisma.GuestGetPayload<{ select: typeof PERSON }>;

const on = (moment: Date): string => formatDay(indiaDay(moment));

/** The lines that say something. */
const said = (lines: readonly (readonly [string, string | null])[]): HeldFact[] =>
  lines.flatMap(([label, value]) => (value === null || value === "" ? [] : [{ label, value }]));

const ageOf = ({ ageBand, age }: Person): string => {
  if (ageBand === "infant") return "Under one year";
  if (ageBand === "adult") return "Grown-up";
  return age === null ? "Child" : `Child, ${age}`;
};

const personLines = (person: Person): HeldFact[] =>
  said([
    ["Name", [person.salutation, fullName(person)].filter(Boolean).join(" ")],
    ["To the couple", person.relationToCouple],
    ["Age", ageOf(person)],
    ["Phone", person.phone],
    ["WhatsApp", person.whatsappNumber],
    ["Email", person.email],
    ["Lives in", [person.city, person.country].filter(Boolean).join(", ")],
    ["Food", person.dietaryPreference && FOODS[person.dietaryPreference]],
    ["Asked for", person.specialRequests],
    ["On the list since", `${on(person.createdAt)}. ${CAME_FROM[person.source]}`],
  ]);

const householdLines = ({ household }: Person): HeldFact[] =>
  said([
    ["Household", household.name],
    ["Invited by", SIDES[household.side]],
    ["Group", household.tier],
    ["We write in", LANGUAGES[household.language]],
    ["Agreed to WhatsApp", household.whatsappOptInAt && on(household.whatsappOptInAt)],
    ...household.replies.map(({ channel, submittedAt, noticeVersion }) => {
      const notice = noticeVersion === null ? "" : `, with the privacy notice ${noticeVersion}`;
      return [REPLIED[channel], `${on(submittedAt)}${notice}`] as const;
    }),
  ]);

const answerLines = ({ attendance }: Person): HeldFact[] =>
  attendance.map(({ status, respondedAt, weddingFunction: { name, functionDate } }) => ({
    label: `${name}, ${formatDay(isoDay(functionDate))}`,
    value: ANSWERS[status] + (respondedAt === null ? "" : `, told us on ${on(respondedAt)}`),
  }));

const cameLines = ({ checkIns }: Person): HeldFact[] =>
  checkIns.map(({ cameAt, weddingFunction: { name } }) => ({
    label: name,
    value: `Came in on ${on(cameAt)}, ${indiaClock(cameAt)}`,
  }));

const apartOf = ({ household, ...person }: Person): string[] => [
  ...(person.allergiesText === null ? [] : ["what you are allergic to"]),
  ...(person.accessibilityNeeds === null ? [] : ["what helps you get about"]),
  ...(person.internalNotes === null && household.internalNotes === null
    ? []
    : ["notes our team keeps on you or your household"]),
];

/**
 * What the guest list holds of a guest (D-394): `guests`, `family_groups`, `guest_function_attendance`,
 * `function_check_ins` and `rsvp_responses`. Whoever is erased stays as a number with an answer, an age group and a food, so that the numbers of
 * each function stay as they were.
 */
@Injectable()
export class GuestListRecord extends GuestRecord {
  constructor(
    private readonly prisma: PrismaService,
    private readonly households: HouseholdsRepository,
    private readonly guests: HouseholdGuestsRepository,
  ) {
    super();
  }

  async held({ projectId, guestId }: HeldGuest): Promise<Held> {
    const person = await this.prisma.guest.findFirst({
      where: { id: guestId, projectId },
      select: PERSON,
    });
    if (!person) return { parts: [] };
    return {
      parts: [
        { title: "You", facts: personLines(person) },
        { title: "Your household", facts: householdLines(person) },
        { title: "What you answered", facts: answerLines(person) },
        { title: "When you came", facts: cameLines(person) },
      ],
      apart: apartOf(person),
    };
  }

  async erase(erasure: GuestErasure, tx: Tx): Promise<void> {
    const guestIds = erasure.people.map(({ guestId }) => guestId);
    await this.erasePeople(erasure, guestIds, tx);
    await this.forgetNeeds(erasure.projectId, guestIds, tx);
    await this.eraseHouseholds(erasure, tx);
    const homes = new Set(erasure.people.map(({ householdId }) => householdId));
    for (const id of homes) {
      if (!erasure.emptied.includes(id)) await this.settle(id, erasure, tx);
    }
  }

  /** Nothing of them stays but their answers, their age group and their food. */
  private async erasePeople(
    { projectId, by, at }: GuestErasure,
    guestIds: string[],
    tx: Tx,
  ): Promise<void> {
    const these = { projectId, id: { in: guestIds } };
    // Whoever was off the list already counted for nothing, and goes on doing so.
    const offTheList = {
      where: {
        ...{ projectId, guestId: { in: guestIds }, deletedAt: null },
        guest: { deletedAt: { not: null }, erasedAt: null },
      },
      data: { deletedAt: at, updatedBy: by },
    };
    await tx.guestFunctionAttendance.updateMany(offTheList);
    await tx.functionCheckIn.updateMany(offTheList);
    await tx.guest.updateMany({
      where: { ...these, deletedAt: null },
      data: { status: "removed", deletedAt: at },
    });
    await tx.guest.updateMany({
      where: these,
      data: { ...NOBODY, erasedAt: at, updatedBy: by },
    });
  }

  private async eraseHouseholds(
    { projectId, emptied, by, at }: GuestErasure,
    tx: Tx,
  ): Promise<void> {
    await tx.familyGroup.updateMany({
      where: { projectId, id: { in: [...emptied] }, deletedAt: null },
      data: { deletedAt: at },
    });
    await tx.familyGroup.updateMany({
      where: { projectId, id: { in: [...emptied] } },
      data: { ...NO_HOUSEHOLD, erasedAt: at, updatedBy: by },
    });
  }

  /** Takes a household off the list once nobody of it is on it, and gives one that stays a main contact again. */
  private async settle(id: string, { projectId, by }: GuestErasure, tx: Tx): Promise<void> {
    const home = await tx.familyGroup.findFirst({
      where: { id, projectId },
      select: { deletedAt: true, guests: { where: { erasedAt: null }, select: HOUSEMATE } },
    });
    if (!home) return;
    if (householdAfter({ isOnList: home.deletedAt === null }, home.guests) === "taken_off") {
      await this.households.remove(id, by, tx);
      return;
    }
    const next = nextContact(home.guests);
    if (next) await this.guests.makePrimary({ id: next.id, familyGroupId: id }, by, tx);
  }

  /** A kept reply says by their ids who told AMPM of an allergy or a need: they are no longer among them. */
  private async forgetNeeds(projectId: string, guestIds: string[], tx: Tx): Promise<void> {
    await tx.$executeRaw`
      UPDATE rsvp_responses r
      SET payload_json = jsonb_set(r.payload_json, '{needs}', (
        SELECT coalesce(jsonb_agg(needs.id), '[]'::jsonb)
        FROM jsonb_array_elements_text(r.payload_json -> 'needs') AS needs(id)
        WHERE NOT (needs.id = ANY(${guestIds}::text[]))))
      WHERE r.project_id = ${projectId}::uuid AND r.payload_json -> 'needs' ?| ${guestIds}::text[]`;
  }
}

const NOBODY = {
  firstName: ERASED,
  isGroupPrimary: false,
  salutation: null,
  lastName: null,
  relationToCouple: null,
  age: null,
  email: null,
  phone: null,
  whatsappNumber: null,
  city: null,
  country: null,
  allergiesText: null,
  accessibilityNeeds: null,
  specialRequests: null,
  internalNotes: null,
} as const satisfies Prisma.GuestUncheckedUpdateManyInput;

const NO_HOUSEHOLD = {
  name: ERASED,
  tier: null,
  invitedByContactId: null,
  whatsappOptInAt: null,
  internalNotes: null,
} as const satisfies Prisma.FamilyGroupUncheckedUpdateManyInput;
