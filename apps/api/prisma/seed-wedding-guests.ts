/*
 * The guests of Rhea's wedding (module J, D-354): five households on both sides, with children, food of every kind, one
 * who cannot come, one not yet asked by phone and one who needs a ramp. Synthetic throughout (data.md): invented
 * people, reserved numbers and example addresses. Made once, for a wedding with no household at all, so re-seeding
 * never brings back one that was changed or taken off.
 */
import type { AttendanceStatus, Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

type SeedGuest = Partial<Prisma.GuestUncheckedCreateInput> & { readonly firstName: string };

interface SeedHousehold {
  readonly name: string;
  readonly side: "bride" | "groom" | "both";
  readonly tier: string;
  readonly more?: Partial<Prisma.FamilyGroupUncheckedCreateInput>;
  /** What they said, by the function's name; one not named here they are not asked to. */
  readonly answers: Readonly<Record<string, AttendanceStatus>>;
  readonly guests: readonly [SeedGuest, ...SeedGuest[]];
}

const EVERYTHING = ["Mehendi", "Haldi", "Sangeet", "Pheras"] as const;
const all = (status: AttendanceStatus): Record<string, AttendanceStatus> =>
  Object.fromEntries(EVERYTHING.map((name) => [name, status]));

const HOUSEHOLDS: readonly SeedHousehold[] = [
  {
    name: "Kapoor family",
    side: "bride",
    tier: "Family",
    more: { internalNotes: "Meera's allergy is serious. Tell the kitchen by name." },
    answers: all("attending"),
    guests: [
      {
        firstName: "Rohan",
        lastName: "Kapoor",
        phone: "+911234567101",
        whatsappNumber: "+911234567101",
        email: "rohan.kapoor@example.com",
        city: "Delhi",
        dietaryPreference: "veg",
      },
      {
        firstName: "Meera",
        lastName: "Kapoor",
        dietaryPreference: "veg",
        allergiesText: "Peanuts, severe",
      },
      { firstName: "Aarush", lastName: "Kapoor", ageBand: "child", age: 8 },
      {
        firstName: "Savitri",
        lastName: "Kapoor",
        relationToCouple: "Rohan's mother",
        dietaryPreference: "jain",
        accessibilityNeeds: "Uses a wheelchair; a ramp, and a room near the lift",
      },
    ],
  },
  {
    name: "Mehta",
    side: "groom",
    tier: "Friends",
    answers: { Sangeet: "attending", Pheras: "attending" },
    guests: [
      {
        firstName: "Dev",
        lastName: "Mehta",
        phone: "+911234567102",
        dietaryPreference: "non_veg",
      },
    ],
  },
  {
    name: "Iyer family",
    side: "bride",
    tier: "Friends",
    more: { maxAdditionalGuests: 1 },
    answers: all("no_response"),
    guests: [
      { firstName: "Kavya", lastName: "Iyer", phone: "+911234567103" },
      { firstName: "Arjun", ageBand: "infant" },
    ],
  },
  {
    name: "Rao family",
    side: "groom",
    tier: "VIP",
    more: { language: "hi" },
    answers: { ...all("no_response"), Sangeet: "tentative" },
    guests: [
      { firstName: "Sanjay", lastName: "Rao", phone: "+911234567104", city: "Jaipur" },
      { firstName: "Lata", lastName: "Rao", dietaryPreference: "eggetarian" },
    ],
  },
  {
    name: "Joshi",
    side: "groom",
    tier: "Friends",
    answers: all("not_attending"),
    guests: [
      { firstName: "Nikhil", lastName: "Joshi", email: "nikhil.joshi@example.com" },
      { firstName: "Tara", lastName: "Joshi" },
    ],
  },
];

interface Made {
  readonly projectId: string;
  readonly createdBy: string;
}

/** One household with its people, and what each of them said of the functions they are asked to. */
async function makeHousehold(
  prisma: PrismaClient,
  { projectId, createdBy }: Made,
  { name, side, tier, more, answers, guests }: SeedHousehold,
): Promise<void> {
  const by = { projectId, source: "client_list", createdBy } as const;
  const { id: familyGroupId } = await prisma.familyGroup.create({
    data: { ...by, name, side, tier, ...more },
    select: { id: true },
  });
  const functions = await prisma.weddingFunction.findMany({
    where: { projectId, deletedAt: null, name: { in: Object.keys(answers) } },
    select: { id: true, name: true },
  });
  const told = { respondedAt: new Date(), responseSource: "ampm_call" } as const;
  const asked = functions.map((one) => {
    const status = answers[one.name] ?? "no_response";
    return { projectId, functionId: one.id, status, ...(status === "no_response" ? {} : told) };
  });
  for (const [index, guest] of guests.entries()) {
    const { id: guestId } = await prisma.guest.create({
      data: { ...guest, ...by, familyGroupId, isGroupPrimary: index === 0 },
      select: { id: true },
    });
    await prisma.guestFunctionAttendance.createMany({
      data: asked.map((one) => ({ ...one, guestId })),
    });
  }
}

/** Seeds the households once; run after the wedding's functions exist. */
export async function seedWeddingGuests(
  prisma: PrismaClient,
  { projectId, guestsUserIds, leadUserId }: SeedWedding,
): Promise<void> {
  if ((await prisma.familyGroup.count({ where: { projectId } })) > 0) return;
  const createdBy = guestsUserIds[0] ?? leadUserId;
  for (const household of HOUSEHOLDS)
    await makeHousehold(prisma, { projectId, createdBy }, household);
  await prisma.weddingGuestSettings.create({
    data: {
      projectId,
      rsvpPhone: "+911234567105",
      rsvpHours: "10 am to 7 pm, Monday to Saturday",
      asksTravel: true,
      createdBy,
    },
  });
}
