/*
 * What the guests of Rhea's wedding will be sent (module J, D-338): the save the date, which the family agreed to; the
 * invitation, which they are deciding on, with words of its own for each side; and a reminder nobody has written yet.
 * Each is made once, so re-seeding never undoes what was done with it since.
 */
import { randomUUID } from "node:crypto";

import type {
  InvitationChannel,
  InvitationStatus,
  InvitationType,
  PrismaClient,
} from "../src/generated/prisma/client.js";
import { board, card } from "../src/modules/demo/sample-design-art.js";
import { toStoredWords } from "../src/modules/invitations/invitation-words.js";
import { LocalStorageAdapter } from "../src/storage/local.adapter.js";
import {
  ago,
  askFamily,
  seedPicture,
  type SeedPicture,
  type SeedShown,
} from "./seed-shown-versions.js";
import type { SeedWedding } from "./seed-wedding.js";

interface SeedVersion extends SeedShown {
  readonly summary: string;
  readonly words: Parameters<typeof toStoredWords>[0];
  readonly pictures: readonly SeedPicture[];
}

interface SeedInvitation {
  readonly title: string;
  readonly invitationType: InvitationType;
  readonly channels: InvitationChannel[];
  readonly status: InvitationStatus;
  /** The design it is drawn as, by its title. */
  readonly design?: string;
  readonly version?: SeedVersion;
}

const INVITATIONS: readonly SeedInvitation[] = [
  {
    title: "Invitation suite",
    invitationType: "invitation",
    channels: ["whatsapp", "email", "print"],
    status: "review",
    design: "The invitation card",
    version: {
      summary: "Gold foil on ivory, and the same picture for WhatsApp.",
      status: "shared",
      words: [
        {
          side: "bride",
          text: "With the blessings of our elders\n\nMeera and Rohan invite you to the wedding of their daughter\n\nRhea\nwith Aarav\n\nThree days by the lake in Udaipur",
        },
        {
          side: "groom",
          text: "With the blessings of our elders\n\nAnita and Kabir invite you to the wedding of their son\n\nAarav\nwith Rhea\n\nThree days by the lake in Udaipur",
        },
      ],
      pictures: [[card, "The front of the card"]],
      shared: 2,
    },
  },
  {
    title: "Save the date",
    invitationType: "save_the_date",
    channels: ["whatsapp"],
    status: "approved",
    version: {
      summary: "One picture and two lines, for every phone.",
      status: "approved",
      words: [
        {
          side: "both",
          text: "Rhea and Aarav are getting married by the lake in Udaipur.\nKeep the days free. The invitation follows.",
        },
      ],
      pictures: [[board, "The colours of the three days"]],
      shared: 20,
      said: ["approved", 18, "Short and sweet."],
    },
  },
  {
    title: "Reminder to answer",
    invitationType: "reminder",
    channels: ["whatsapp", "sms"],
    status: "draft",
  },
];

/** The version of one invitation, with its words, its pictures and what the family was asked. */
async function seedVersion(
  prisma: PrismaClient,
  wedding: SeedWedding,
  invitationId: string,
  version: SeedVersion,
): Promise<void> {
  const storage = new LocalStorageAdapter(process.env["STORAGE_LOCAL_DIR"] ?? ".storage", "");
  const { staffUserId: by, clientUserId } = wedding;
  const { summary, status, words, pictures, shared, said } = version;
  const [id, versionNumber] = [randomUUID(), 1];
  const about = { recordType: "invitation_version", recordId: id, versionNumber } as const;
  const asked = await askFamily(prisma, wedding, about, version);
  const answered = said && { decidedAt: ago(said[1]), decidedBy: clientUserId };
  const data = { id, invitationId, versionNumber, summary, status, ...toStoredWords(words) };
  await prisma.invitationVersion.create({
    data: { ...data, createdBy: by, ...asked, ...answered },
  });
  const owner = { ownerType: "invitation_version", ownerId: id } as const;
  for (const [sortOrder, picture] of pictures.entries()) {
    const of = { sortOrder, isShown: shared !== undefined, by };
    await seedPicture(prisma, storage, picture, { ...owner, ...of });
  }
}

/** Seeds them; run after the wedding's designs. The pictures go where the API keeps its own. */
export async function seedWeddingInvitations(
  prisma: PrismaClient,
  wedding: SeedWedding,
): Promise<void> {
  const { projectId, staffUserId: createdBy } = wedding;
  const designs = await prisma.designItem.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, title: true },
  });
  for (const { design, version, ...said } of INVITATIONS) {
    if ((await prisma.invitation.count({ where: { projectId, title: said.title } })) > 0) continue;
    const designItemId = designs.find(({ title }) => title === design)?.id ?? null;
    const clientVisible = version?.shared !== undefined;
    const { id } = await prisma.invitation.create({
      data: { projectId, ...said, designItemId, clientVisible, createdBy },
      select: { id: true },
    });
    if (version) await seedVersion(prisma, wedding, id, version);
  }
}
