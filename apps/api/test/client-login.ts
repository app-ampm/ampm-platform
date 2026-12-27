import type { PrismaService } from "../src/db/prisma.service.js";

/** A client who can sign in and may buy a plan. */
export interface ClientLogin {
  /** Mints their token: `await mint(client.subject)`. */
  readonly subject: string;
  readonly userId: string;
  readonly accountId: string;
}

const subjectOf = (tag: string): string => `local:${tag.toLowerCase()}`;

/**
 * An account of its own with one client on it, their wedding details confirmed, so that the portal may sell them a
 * plan (D-218). `tag` names them all, and `removeClientLogin(prisma, tag)` takes them away again with what the
 * client left: what they saved, asked and bought.
 *
 * @example
 * const client = await makeClientLogin(prisma, "E2E-Renewal");
 * const bearer = `Bearer ${await mint(client.subject)}`;
 */
export async function makeClientLogin(prisma: PrismaService, tag: string): Promise<ClientLogin> {
  const subject = subjectOf(tag);
  const account = await prisma.clientAccount.create({
    data: { name: tag, status: "prospect", weddingDetailsAt: new Date() },
  });
  const user = await prisma.user.create({
    data: {
      userType: "client",
      name: tag,
      email: `${tag.toLowerCase()}@example.com`,
      status: "active",
      identitySubject: subject,
    },
  });
  await prisma.accountContact.create({
    data: { accountId: account.id, name: tag, relation: "primary", userId: user.id },
  });
  return { subject, userId: user.id, accountId: account.id };
}

/** Removes the client `makeClientLogin` made and everything of theirs; nothing when there is none. */
export async function removeClientLogin(prisma: PrismaService, tag: string): Promise<void> {
  const accounts = await prisma.clientAccount.findMany({ where: { name: tag } });
  const its = { accountId: { in: accounts.map((account) => account.id) } };
  const enquiries = await prisma.hotelEnquiry.findMany({ where: its, select: { id: true } });
  const ofThose = { enquiryId: { in: enquiries.map((enquiry) => enquiry.id) } };
  await prisma.hotelEnquiryEvent.deleteMany({ where: ofThose });
  await prisma.hotelEnquiry.deleteMany({ where: its });
  await prisma.savedHotel.deleteMany({ where: its });
  await prisma.payment.deleteMany({ where: its });
  await prisma.subscription.deleteMany({ where: its });
  await prisma.accountContact.deleteMany({ where: its });
  await prisma.clientAccount.deleteMany({ where: { name: tag } });
  const user = await prisma.user.findFirst({ where: { identitySubject: subjectOf(tag) } });
  if (!user) return;
  await prisma.notification.deleteMany({ where: { recipientId: user.id } });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  await prisma.user.delete({ where: { id: user.id } });
}
