import { Injectable } from "@nestjs/common";
import { formatDay, indiaDay } from "@ampm/core";

import {
  ERASED,
  type ErasedPerson,
  type GuestErasure,
  GuestRecord,
  type Held,
  type HeldFact,
  type HeldGuest,
  type WeddingErasure,
} from "../../../common/guest-record.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { GuestHelpKind, Prisma } from "../../../generated/prisma/client.js";
import { fullName } from "../guest-name.js";

type Tx = Prisma.TransactionClient;

/** Those who said who they are, whom the list did not know at that link. */
const CLAIMS: GuestHelpKind[] = ["match", "new_link"];

const ASKED: Readonly<Record<GuestHelpKind, string>> = {
  match: "Could not find an invitation",
  new_link: "Asked for a new link",
  correction: "Asked us to change a reply",
  question: "Asked us something",
};

const REQUEST = {
  requestType: true,
  claimedName: true,
  claimedPhone: true,
  message: true,
  createdAt: true,
} as const satisfies Prisma.GuestSupportRequestSelect;

type RequestRow = Prisma.GuestSupportRequestGetPayload<{ select: typeof REQUEST }>;

const on = (moment: Date): string => formatDay(indiaDay(moment));

const requestLine = (row: RequestRow): HeldFact => ({
  label: `${ASKED[row.requestType]}, ${on(row.createdAt)}`,
  value: row.message ?? [row.claimedName, row.claimedPhone].filter(Boolean).join(", "),
});

type Known = Pick<ErasedPerson, "householdId" | "name" | "numbers">;

const named = (name: string) => ({
  claimedName: { equals: name, mode: "insensitive" as const },
});

/** A claim that is surely one of these people's: from their number, or in their name for their own household. */
const surelyOf = (people: readonly Known[]): Prisma.GuestSupportRequestWhereInput[] => [
  { claimedPhone: { in: people.flatMap(({ numbers }) => [...numbers]) } },
  ...people.map(({ name, householdId }) => ({ ...named(name), familyGroupId: householdId })),
];

/**
 * Those that go with them: the ones in their name that were closed without a household too. One that still waits, from a
 * number AMPM does not know, may be another person's of the same name, and is left for the team.
 */
const goesWith = (people: readonly Known[]): Prisma.GuestSupportRequestWhereInput[] => [
  ...surelyOf(people),
  ...people.map(({ name }) => ({ ...named(name), status: "closed" as const })),
];

/** A claim has a name and no message, and what a known household wrote has a message and no name. */
const NOT_ERASED = {
  OR: [{ claimedName: { not: ERASED } }, { message: { not: ERASED } }],
} as const satisfies Prisma.GuestSupportRequestWhereInput;

/**
 * What the links hold of a guest (D-394): `rsvp_tokens`, `guest_sessions` and `guest_support_requests`. A household that
 * is erased loses its link and whoever is on it; what somebody wrote to ask for help goes with them. A household that
 * stays keeps what it wrote, and loses the calls in which the one who is erased said who they are.
 */
@Injectable()
export class GuestLinksRecord extends GuestRecord {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async held({ projectId, guestId, householdId }: HeldGuest): Promise<Held> {
    const [links, visits, requests] = await Promise.all([
      this.prisma.rsvpToken.findMany({
        where: { projectId, familyGroupId: householdId, deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true, accessCount: true, lastAccessedAt: true, revokedAt: true },
      }),
      this.prisma.guestSession.findMany({
        where: { projectId, familyGroupId: householdId, deletedAt: null },
        orderBy: { startedAt: "asc" },
        select: { startedAt: true, lastSeenAt: true },
      }),
      this.requestsOf(projectId, guestId, householdId),
    ]);
    const linkLines = links.map(({ createdAt, accessCount, lastAccessedAt, revokedAt }) => ({
      label: `Link made on ${on(createdAt)}${revokedAt ? `, stopped on ${on(revokedAt)}` : ""}`,
      value: lastAccessedAt
        ? `Opened ${accessCount === 1 ? "once" : `${accessCount} times`}, last on ${on(lastAccessedAt)}`
        : "Not opened",
    }));
    const visitLines = visits.map(({ startedAt, lastSeenAt }) => ({
      label: `Your household’s page opened on ${on(startedAt)}`,
      value: `Last used on ${on(lastSeenAt)}`,
    }));
    return {
      parts: [
        { title: "Your household’s link", facts: [...linkLines, ...visitLines] },
        { title: "What you wrote to us", facts: requests.map(requestLine) },
      ],
    };
  }

  private async requestsOf(
    projectId: string,
    guestId: string,
    householdId: string,
  ): Promise<RequestRow[]> {
    const guest = await this.prisma.guest.findFirst({
      where: { id: guestId, projectId },
      select: { firstName: true, lastName: true, phone: true, whatsappNumber: true },
    });
    if (!guest) return [];
    const numbers = [guest.phone, guest.whatsappNumber].flatMap((number) => number ?? []);
    const theirs = surelyOf([{ householdId, name: fullName(guest), numbers }]);
    return this.prisma.guestSupportRequest.findMany({
      where: {
        ...{ projectId, deletedAt: null },
        OR: [
          { requestType: { notIn: CLAIMS }, familyGroupId: householdId },
          { requestType: { in: CLAIMS }, OR: theirs },
        ],
      },
      orderBy: { createdAt: "asc" },
      select: REQUEST,
    });
  }

  async erase({ projectId, people, emptied, by, at }: GuestErasure, tx: Tx): Promise<void> {
    const homes = { projectId, familyGroupId: { in: [...emptied] } };
    await tx.rsvpToken.updateMany({
      where: { ...homes, revokedAt: null },
      data: { revokedAt: at, revokedBy: by, updatedBy: by },
    });
    await tx.guestSession.updateMany({
      where: { ...homes, endedAt: null },
      data: { endedAt: at, updatedBy: by },
    });
    const theirs: Prisma.GuestSupportRequestWhereInput = {
      projectId,
      OR: [
        { familyGroupId: { in: [...emptied] } },
        { requestType: { in: CLAIMS }, OR: goesWith(people) },
      ],
    };
    await this.eraseRequests(theirs, { by, at }, tx);
  }

  /** Strangers who asked for help and were found on no list, or wrote again after their household went. */
  override async leftIn(projectId?: string): Promise<readonly string[]> {
    const rows = await this.prisma.guestSupportRequest.findMany({
      where: { ...NOT_ERASED, ...(projectId === undefined ? {} : { projectId }) },
      distinct: ["projectId"],
      select: { projectId: true },
    });
    return rows.map((row) => row.projectId);
  }

  override eraseLeft({ projectId, ...agreed }: WeddingErasure, tx: Tx): Promise<number> {
    return this.eraseRequests({ ...NOT_ERASED, projectId }, agreed, tx);
  }

  /**
   * Each keeps its kind and its days; one that waits is closed, since nobody is left to answer. Answers how many there
   * were.
   */
  private async eraseRequests(
    theirs: Prisma.GuestSupportRequestWhereInput,
    { by, at }: Pick<GuestErasure, "by" | "at">,
    tx: Tx,
  ): Promise<number> {
    const ids = await tx.guestSupportRequest.findMany({ where: theirs, select: { id: true } });
    const these = { id: { in: ids.map(({ id }) => id) } };
    await tx.guestSupportRequest.updateMany({
      where: { ...these, status: "open" },
      data: { status: "closed", resolvedAt: at, resolvedBy: by, resolutionText: ERASED },
    });
    await tx.guestSupportRequest.updateMany({
      where: { ...these, resolutionText: { not: null } },
      data: { resolutionText: ERASED },
    });
    await tx.guestSupportRequest.updateMany({
      where: { ...these, requestType: { in: CLAIMS } },
      data: { claimedName: ERASED, claimedPhone: "", updatedBy: by },
    });
    await tx.guestSupportRequest.updateMany({
      where: { ...these, requestType: { notIn: CLAIMS } },
      data: { message: ERASED, updatedBy: by },
    });
    return ids.length;
  }
}
